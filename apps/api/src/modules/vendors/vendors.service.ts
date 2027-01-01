import { ConflictException, ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService, WITH_BANK_DETAILS } from '../../db/prisma.service';
import { Prisma, VendorStatus, ProcurementCategory, OrderStatus } from '@prisma/client';

@Injectable()
export class VendorsService {
  constructor(private prisma: PrismaService) {}

  async registerVendor(vendorData: {
    legalName: string;
    cacNumber?: string;
    tin?: string;
    contactName: string;
    contactEmail: string;
    contactPhone: string;
    categories: ProcurementCategory[];
    regions: string[];
    bankName?: string;
    bankAccountNo?: string;
    bankAccountName?: string;
    description?: string;
  }, userId?: string) {
    if (userId && (await this.prisma.vendor.findUnique({ where: { userId } }))) {
      throw new ConflictException('You already have a vendor profile');
    }

    const vendor = await this.prisma.vendor.create({
      omit: WITH_BANK_DETAILS,
      data: {
        userId,
        legalName: vendorData.legalName,
        cacNumber: vendorData.cacNumber,
        tin: vendorData.tin,
        contactName: vendorData.contactName,
        contactEmail: vendorData.contactEmail,
        contactPhone: vendorData.contactPhone,
        categories: vendorData.categories,
        regions: vendorData.regions,
        bankName: vendorData.bankName,
        bankAccountNo: vendorData.bankAccountNo,
        bankAccountName: vendorData.bankAccountName,
        // Note: description field doesn't exist in the schema, so we're excluding it
      },
    });

    return vendor;
  }

  async findAll(filters?: {
    status?: VendorStatus;
    category?: ProcurementCategory;
    region?: string;
    search?: string;
  }) {
    const whereClause: Prisma.VendorWhereInput = {};

    if (filters?.status) {
      whereClause.status = filters.status;
    }

    if (filters?.category) {
      whereClause.categories = { has: filters.category };
    }

    if (filters?.region) {
      whereClause.regions = { has: filters.region };
    }

    if (filters?.search) {
      whereClause.OR = [
        { legalName: { contains: filters.search, mode: 'insensitive' } },
        { contactName: { contains: filters.search, mode: 'insensitive' } },
        { contactEmail: { contains: filters.search, mode: 'insensitive' } },
      ];
    }

    return this.prisma.vendor.findMany({
      omit: WITH_BANK_DETAILS,
      where: whereClause,
      include: {
        quotes: {
          include: {
            request: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string, hideBudget: boolean) {
    const vendor = await this.prisma.vendor.findUnique({
      omit: WITH_BANK_DETAILS,
      where: { id },
      include: {
        quotes: {
          include: {
            request: { omit: { budgetMin: hideBudget, budgetMax: hideBudget } },
          },
        },
        documents: true,
      },
    });

    if (!vendor) {
      throw new Error(`Vendor ${id} not found`);
    }

    return vendor;
  }

  async assertOwnedBy(id: string, userId: string) {
    const vendor = await this.prisma.vendor.findUnique({ where: { id }, select: { userId: true } });
    if (vendor?.userId !== userId) {
      throw new ForbiddenException('You can only access your own vendor profile');
    }
  }

  async updateProfile(id: string, updateData: Partial<{
    legalName: string;
    cacNumber?: string;
    tin?: string;
    contactName: string;
    contactEmail: string;
    contactPhone: string;
    categories: ProcurementCategory[];
    regions: string[];
    bankName?: string;
    bankAccountNo?: string;
    bankAccountName?: string;
    description?: string;
  }>) {
    const vendor = await this.prisma.vendor.findUnique({
      where: { id },
    });

    if (!vendor) {
      throw new Error(`Vendor ${id} not found`);
    }

    const updatedVendor = await this.prisma.vendor.update({
      omit: WITH_BANK_DETAILS,
      where: { id },
      data: {
        ...updateData,
        categories: updateData.categories,
        regions: updateData.regions,
      },
    });

    return updatedVendor;
  }

  async updateVendorStatus(id: string, newStatus: VendorStatus, updatedBy: string) {
    const vendor = await this.prisma.vendor.findUnique({
      where: { id },
    });

    if (!vendor) {
      throw new Error(`Vendor ${id} not found`);
    }

    const updatedVendor = await this.prisma.vendor.update({
      where: { id },
      data: {
        status: newStatus,
      },
    });

    // Create an audit log entry for the status change
    await this.prisma.auditLog.create({
      data: {
        actorId: updatedBy,
        action: 'UPDATE_VENDOR_STATUS',
        resource: 'VENDOR',
        resourceId: id,
        metadata: {
          previousStatus: vendor.status,
          newStatus,
        },
      },
    });

    return updatedVendor;
  }

  async getVendorPerformance(vendorId: string) {
    const vendor = await this.prisma.vendor.findUnique({
      where: { id: vendorId },
      include: {
        quotes: {
          include: {
            order: {
              include: {
                payments: true,
                disputes: true,
              },
            },
          },
        },
      },
    });

    if (!vendor) {
      throw new Error(`Vendor ${vendorId} not found`);
    }

    // Calculate performance metrics
    const totalQuotes = vendor.quotes.length;
    const acceptedQuotes = vendor.quotes.filter(quote => quote.order !== null).length;
    
    const totalRevenue = vendor.quotes
      .filter(quote => quote.order !== null)
      .reduce((sum, quote) => {
        if (quote.order && quote.order.payments.length > 0) {
          return sum + quote.order.totalAmount;
        }
        return sum;
      }, 0);

    // Count orders with disputes
    const disputedOrders = vendor.quotes
      .filter(quote => quote.order !== null && quote.order.disputes.length > 0)
      .length;

    const disputeRate = totalQuotes > 0 ? (disputedOrders / totalQuotes) * 100 : 0;
    
    // Calculate on-time delivery rate (assuming delivered orders are on time)
    const deliveredOrders = vendor.quotes.filter(quote => 
      quote.order && quote.order.status === 'DELIVERED'
    ).length;
    
    const onTimeRate = acceptedQuotes > 0 ? (deliveredOrders / acceptedQuotes) * 100 : 0;

    // Calculate defect rate (orders with disputes)
    const defectRate = disputeRate;

    // Update vendor performance metrics in the database
    await this.prisma.vendor.update({
      where: { id: vendorId },
      data: {
        onTimeRate,
        defectRate,
        disputeRate,
        totalOrders: acceptedQuotes,
      },
    });

    return {
      vendorId: vendor.id,
      legalName: vendor.legalName,
      totalQuotes,
      acceptedQuotes,
      totalRevenue,
      onTimeRate: parseFloat(onTimeRate.toFixed(2)),
      defectRate: parseFloat(defectRate.toFixed(2)),
      disputeRate: parseFloat(disputeRate.toFixed(2)),
      totalOrders: acceptedQuotes,
    };
  }

  async submitDocument(vendorId: string, documentData: {
    documentType: string;
    fileUrl: string;
    fileName: string;
    description?: string;
  }) {
    const vendor = await this.prisma.vendor.findUnique({
      where: { id: vendorId },
    });

    if (!vendor) {
      throw new Error(`Vendor ${vendorId} not found`);
    }

    const document = await this.prisma.vendorDocument.create({
      data: {
        vendorId,
        label: documentData.documentType, // Using 'label' field instead of 'type' to match schema
        fileUrl: documentData.fileUrl,
        fileType: documentData.fileName.split('.').pop() || 'unknown', // Extract file extension as type
        uploadedAt: new Date(),
      },
    });

    return document;
  }

  // Advanced Vendor Management Features
  
  async getAdvancedVendorMetrics(vendorId: string) {
    const vendor = await this.prisma.vendor.findUnique({
      where: { id: vendorId },
      include: {
        quotes: {
          include: {
            request: true,  // Adding request relation to access category
            order: {
              include: {
                payments: true,
                disputes: true,
                shipments: true,
              },
            },
          },
        },
      },
    });

    if (!vendor) {
      throw new Error(`Vendor ${vendorId} not found`);
    }

    // Calculate advanced metrics
    const totalQuotes = vendor.quotes.length;
    const acceptedQuotes = vendor.quotes.filter(quote => quote.order !== null).length;
    const rejectedQuotes = totalQuotes - acceptedQuotes;
    
    const totalRevenue = vendor.quotes
      .filter(quote => quote.order !== null)
      .reduce((sum, quote) => {
        if (quote.order) {
          return sum + quote.order.totalAmount;
        }
        return sum;
      }, 0);

    // Revenue by category
    const revenueByCategory: Record<string, number> = {};
    vendor.quotes.forEach(quote => {
      if (quote.order) {
        const category = quote.request.category; // Now accessing the request relation
        if (!revenueByCategory[category]) {
          revenueByCategory[category] = 0;
        }
        revenueByCategory[category] += quote.order.totalAmount;
      }
    });

    // Count orders with disputes
    const disputedOrders = vendor.quotes
      .filter(quote => quote.order !== null && quote.order.disputes.length > 0)
      .length;

    const disputeRate = totalQuotes > 0 ? (disputedOrders / totalQuotes) * 100 : 0;
    
    // On-time delivery rate
    const deliveredOrders = vendor.quotes.filter(quote => 
      quote.order && quote.order.status === OrderStatus.DELIVERED
    ).length;
    
    const onTimeRate = acceptedQuotes > 0 ? (deliveredOrders / acceptedQuotes) * 100 : 0;

    // Average response time to RFQs
    const avgResponseTime = vendor.quotes.reduce((sum, quote) => {
      if (quote.createdAt && quote.request?.createdAt) { // Now we have the request relation
        const requestDate = new Date(quote.request.createdAt).getTime();
        const quoteDate = new Date(quote.createdAt).getTime();
        return sum + (quoteDate - requestDate);
      }
      return sum;
    }, 0) / (vendor.quotes.length || 1);

    // Payment collection rate
    const paidOrders = vendor.quotes.filter(quote => 
      quote.order && quote.order.payments.some(p => p.status === 'PAID' || p.status === 'SETTLED')
    ).length;
    const paymentCollectionRate = acceptedQuotes > 0 ? (paidOrders / acceptedQuotes) * 100 : 0;

    // Category-wise performance
    const categoryPerformance = Object.entries(revenueByCategory).map(([category, revenue]) => ({
      category,
      revenue,
      count: vendor.quotes.filter(q => q.request.category === category && q.order).length
    }));

    return {
      vendorId: vendor.id,
      legalName: vendor.legalName,
      totalQuotes,
      acceptedQuotes,
      rejectedQuotes,
      acceptanceRate: totalQuotes > 0 ? (acceptedQuotes / totalQuotes) * 100 : 0,
      totalRevenue,
      revenueByCategory,
      onTimeRate: parseFloat(onTimeRate.toFixed(2)),
      disputeRate: parseFloat(disputeRate.toFixed(2)),
      avgResponseTime: avgResponseTime > 0 ? avgResponseTime : null,
      paymentCollectionRate: parseFloat(paymentCollectionRate.toFixed(2)),
      categoryPerformance,
    };
  }

  async getTopVendorsByCategory(category: ProcurementCategory, limit: number = 10) {
    // Find vendors that operate in the specified category
    const vendorsInCategory = await this.prisma.vendor.findMany({
      where: {
        categories: { has: category },
        status: VendorStatus.APPROVED, // Only consider approved vendors
      },
      include: {
        quotes: {
          include: {
            order: {
              include: {
                payments: true,
                disputes: true,
              },
            },
          },
        },
      },
    });

    // Calculate performance scores for each vendor
    const vendorScores = vendorsInCategory.map(vendor => {
      // Calculate score based on various factors
      const completedOrders = vendor.quotes.filter(quote => 
        quote.order && quote.order.status === OrderStatus.DELIVERED
      ).length;
      
      const totalOrders = vendor.quotes.filter(quote => quote.order).length;
      
      // Calculate dispute rate
      const disputedOrders = vendor.quotes.filter(quote => 
        quote.order && quote.order.disputes.length > 0
      ).length;
      
      // Calculate total revenue
      const revenue = vendor.quotes
        .filter(quote => quote.order)
        .reduce((sum, quote) => sum + (quote.order?.totalAmount || 0), 0);
        
      // Performance score calculation
      let performanceScore = 0;
      if (totalOrders > 0) {
        const completionRate = completedOrders / totalOrders;
        const disputeRate = disputedOrders / totalOrders;
        performanceScore = (completionRate * 100) - (disputeRate * 50);
      }
      
      // Add revenue factor to the score
      const revenueFactor = revenue / 1000000; // Normalize large revenue values
      
      return {
        ...vendor,
        performanceScore: performanceScore + revenueFactor,
        completedOrders,
        totalOrders,
        revenue,
      };
    });

    // Sort by performance score and return top vendors
    return vendorScores
      .sort((a, b) => b.performanceScore - a.performanceScore)
      .slice(0, limit);
  }

  async recommendVendors(requestId: string) {
    const request = await this.prisma.request.findUnique({
      where: { id: requestId },
      include: {
        rfqs: {
          include: {
            vendor: true,
          },
        },
      },
    });

    if (!request) {
      throw new Error(`Request ${requestId} not found`);
    }

    // Find vendors that haven't received an RFQ yet for this request
    const categoryVendors = await this.prisma.vendor.findMany({
      where: {
        categories: { has: request.category },
        status: VendorStatus.APPROVED,
      },
      include: {
        quotes: {
          include: {
            order: {
              include: {
                disputes: true,
              },
            },
          },
        },
      },
    });

    // Filter out vendors who already received an RFQ for this request
    const rfqVendorIds = request.rfqs.map(rfq => rfq.vendorId);
    const eligibleVendors = categoryVendors.filter(vendor => !rfqVendorIds.includes(vendor.id));

    // Score vendors based on their past performance
    const scoredVendors = eligibleVendors.map(vendor => {
      // Calculate vendor score based on performance metrics
      const totalQuotes = vendor.quotes.length;
      const successfulOrders = vendor.quotes.filter(quote => 
        quote.order && 
        quote.order.status === OrderStatus.DELIVERED &&
        quote.order.disputes.length === 0
      ).length;
      
      const successRate = totalQuotes > 0 ? successfulOrders / totalQuotes : 0;
      
      // Factor in the vendor's tier
      let tierMultiplier = 1;
      switch (vendor.tier) {
        case 'GOLD':
          tierMultiplier = 1.5;
          break;
        case 'SILVER':
          tierMultiplier = 1.2;
          break;
        case 'BRONZE':
          tierMultiplier = 1.0;
          break;
      }
      
      // Calculate final score
      const score = successRate * 100 * tierMultiplier;
      
      return {
        ...vendor,
        score,
      };
    });

    // Sort by score and return top 5
    return scoredVendors
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);
  }
}