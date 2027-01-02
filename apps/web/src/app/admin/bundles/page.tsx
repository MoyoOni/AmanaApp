'use client';

import { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@amana/ui';
import { bundlesApi } from '@/lib/bundles-api';
import { Bundle, BUNDLE_TIERS, BundleAddOn, ProcurementCategory } from '@amana/core';
import { LoadState } from '@/components/ui/load-state';
import { errorMessage } from '@/lib/api';
import { toast } from 'sonner';
import { categoryLabel, readableCode } from '@/lib/status';
import { useIsAdmin } from '@/store/auth';

const EMPTY_FORM = {
  name: '',
  category: ProcurementCategory.CONSTRUCTION as ProcurementCategory,
  tier: BUNDLE_TIERS[0] as string,
  description: '',
  components: [{ id: '', name: '', description: '', quantity: 1, unit: 'unit', minUnitPrice: 0, maxUnitPrice: 0, category: '' }],
  priceMinNgn: 0,
  priceMaxNgn: 0,
  addOns: [] as BundleAddOn[],
  capacity: '',
  deliveryTime: '',
  notIncluded: '',
};

export default function AdminBundlesPage() {
  const isAdmin = useIsAdmin();
  const [bundles, setBundles] = useState<Bundle[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingBundle, setEditingBundle] = useState<Bundle | null>(null);
  
  const [formData, setFormData] = useState(EMPTY_FORM);

  useEffect(() => {
    const fetchBundles = async () => {
      try {
        const data = await bundlesApi.getBundles();
        setBundles(data);
        setLoadFailed(false);
      } catch {
        setLoadFailed(true);
      } finally {
        setLoading(false);
      }
    };

    fetchBundles();
  }, [attempt]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    setFormData(prev => ({ ...prev, [name]: type === 'number' ? Number(value) : value }));
  };

  const handleComponentChange = (index: number, field: string, value: string | number) => {
    const updatedComponents = [...formData.components];
    const current = updatedComponents[index];
    if (!current) return;
    updatedComponents[index] = { ...current, [field]: value };
    setFormData(prev => ({ ...prev, components: updatedComponents }));
  };

  const addComponent = () => {
    setFormData(prev => ({
      ...prev,
      components: [...prev.components, { id: '', name: '', description: '', quantity: 1, unit: 'unit', minUnitPrice: 0, maxUnitPrice: 0, category: '' }]
    }));
  };

  const removeComponent = (index: number) => {
    const updatedComponents = [...formData.components];
    updatedComponents.splice(index, 1);
    setFormData(prev => ({ ...prev, components: updatedComponents }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      if (editingBundle) {
        // Update existing bundle
        const updatedBundle = await bundlesApi.updateBundle(editingBundle.id, formData);
        setBundles(bundles.map(b => b.id === editingBundle.id ? updatedBundle : b));
      } else {
        // Create new bundle
        const newBundle = await bundlesApi.createBundle(formData);
        setBundles([...bundles, newBundle]);
      }
      
      // Reset form
      setFormData(EMPTY_FORM);
      setShowCreateForm(false);
      setEditingBundle(null);
    } catch (error) {
      toast.error(errorMessage(error, 'The bundle could not be saved. Please try again.'));
    }
  };

  const handleEdit = (bundle: Bundle) => {
    setEditingBundle(bundle);
    setFormData({
      name: bundle.name,
      category: bundle.category,
      tier: bundle.tier,
      description: bundle.description,
      components: bundle.components,
      priceMinNgn: bundle.priceMinNgn || 0,
      priceMaxNgn: bundle.priceMaxNgn || 0,
      addOns: bundle.addOns,
      capacity: bundle.capacity ?? '',
      deliveryTime: bundle.deliveryTime ?? '',
      notIncluded: bundle.notIncluded ?? '',
    });
    setShowCreateForm(true);
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm(`Delete this bundle? Buyers will no longer see it.`)) return;

    try {
      await bundlesApi.deleteBundle(id);
      setBundles(bundles.filter(b => b.id !== id));
    } catch (error) {
      toast.error(errorMessage(error, 'The bundle could not be deleted. Please try again.'));
    }
  };

  if (loading) {
    return (
      <>
        <div className="flex items-center justify-center h-64">
          <p>Loading bundles...</p>
        </div>
      </>
    );
  }

  if (loadFailed) {
    return <LoadState isLoading={false} what="the bundles" onRetry={() => setAttempt((count) => count + 1)} />;
  }

  return (
    <>
      <div className="mb-6">
        <h1 className="text-4xl font-extrabold leading-none">Manage Bundles</h1>
        <p className="mt-2 text-gray-600">Create and manage pre-configured procurement bundles</p>
      </div>

      {isAdmin && (
        <div className="flex justify-between mb-6">
          <Button 
            variant="primary" 
            onClick={() => {
              setShowCreateForm(!showCreateForm);
              setEditingBundle(null);
              setFormData(EMPTY_FORM);
            }}
          >
            {showCreateForm ? 'Cancel' : 'Create New Bundle'}
          </Button>
        </div>
      )}

      {showCreateForm && (
        <Card className="p-6 mb-6">
          <h2 className="text-2xl font-bold mb-4">
            {editingBundle ? 'Edit Bundle' : 'Create New Bundle'}
          </h2>
          
          <form onSubmit={handleSubmit}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
              <div>
                <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-1">Name</label>
                <input
                  id="name"
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md"
                  required
                />
              </div>
              
              <div>
                <label htmlFor="category" className="block text-sm font-medium text-gray-700 mb-1">Category</label>
                <select
                  id="category"
                  name="category"
                  value={formData.category}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md"
                  required
                >
                  {Object.values(ProcurementCategory).map(category => (
                    <option key={category} value={category}>
                      {categoryLabel(category)}
                    </option>
                  ))}
                </select>
              </div>
              
              <div>
                <label htmlFor="tier" className="block text-sm font-medium text-gray-700 mb-1">Tier</label>
                <select
                  id="tier"
                  name="tier"
                  value={formData.tier}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md"
                  required
                >
                  {/* Older bundles can have a tier typed in by hand */}
                  {[...new Set([...BUNDLE_TIERS, formData.tier])].map((tier) => (
                    <option key={tier} value={tier}>{tier}</option>
                  ))}
                </select>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Price Range (NGN)</label>
                <div className="flex space-x-2">
                  <input aria-label="Minimum price (NGN)"
                    type="number"
                    name="priceMinNgn"
                    value={formData.priceMinNgn}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md"
                    placeholder="Min"
                  />
                  <input aria-label="Maximum price (NGN)"
                    type="number"
                    name="priceMaxNgn"
                    value={formData.priceMaxNgn}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md"
                    placeholder="Max"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="capacity" className="block text-sm font-medium text-gray-700 mb-1">Seats or power</label>
                <input
                  id="capacity"
                  type="text"
                  name="capacity"
                  value={formData.capacity}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md"
                  placeholder="150 to 300 seats"
                  maxLength={100}
                />
              </div>

              <div>
                <label htmlFor="deliveryTime" className="block text-sm font-medium text-gray-700 mb-1">Typical Delivery Time</label>
                <input
                  id="deliveryTime"
                  type="text"
                  name="deliveryTime"
                  value={formData.deliveryTime}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md"
                  placeholder="2 to 3 weeks"
                  maxLength={100}
                />
              </div>
            </div>
            
            <div className="mb-4">
              <label htmlFor="description" className="block text-sm font-medium text-gray-700 mb-1">Description</label>
              <textarea
                id="description"
                name="description"
                value={formData.description}
                onChange={handleInputChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
                rows={3}
                required
              />
            </div>
            
            <fieldset className="mb-4">
              <legend className="block text-sm font-medium text-gray-700 mb-1">Optional Add-ons</legend>
              <div className="flex flex-wrap gap-x-6">
                {Object.values(BundleAddOn).map((addOn) => (
                  <label key={addOn} className="flex min-h-11 items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={formData.addOns.includes(addOn)}
                      onChange={(e) => setFormData(prev => ({
                        ...prev,
                        addOns: e.target.checked ? [...prev.addOns, addOn] : prev.addOns.filter((other) => other !== addOn),
                      }))}
                    />
                    {readableCode(addOn)}
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="mb-4">
              <label htmlFor="notIncluded" className="block text-sm font-medium text-gray-700 mb-1">What is not included</label>
              <textarea
                id="notIncluded"
                name="notIncluded"
                value={formData.notIncluded}
                onChange={handleInputChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
                rows={2}
                maxLength={1000}
              />
            </div>

            <div className="mb-4">
              <div className="flex justify-between items-center mb-2">
                <label className="block text-sm font-medium text-gray-700">Components</label>
                <Button type="button" variant="secondary" size="sm" onClick={addComponent}>
                  Add Component
                </Button>
              </div>
              
              {formData.components.map((comp, index) => (
                <div key={index} className="grid grid-cols-12 gap-2 mb-2 items-end">
                  <div className="col-span-3">
                    <input aria-label={`Component ${index + 1}: name`}
                      type="text"
                      value={comp.name}
                      onChange={(e) => handleComponentChange(index, 'name', e.target.value)}
                      className="w-full px-2 py-1 border border-gray-300 rounded text-sm"
                      placeholder="Name"
                    />
                  </div>
                  <div className="col-span-3">
                    <input aria-label={`Component ${index + 1}: description`}
                      type="text"
                      value={comp.description}
                      onChange={(e) => handleComponentChange(index, 'description', e.target.value)}
                      className="w-full px-2 py-1 border border-gray-300 rounded text-sm"
                      placeholder="Description"
                    />
                  </div>
                  <div className="col-span-1">
                    <input aria-label={`Component ${index + 1}: qty`}
                      type="number"
                      value={comp.quantity}
                      onChange={(e) => handleComponentChange(index, 'quantity', parseFloat(e.target.value))}
                      className="w-full px-2 py-1 border border-gray-300 rounded text-sm"
                      placeholder="Qty"
                    />
                  </div>
                  <div className="col-span-1">
                    <input aria-label={`Component ${index + 1}: unit`}
                      type="text"
                      value={comp.unit}
                      onChange={(e) => handleComponentChange(index, 'unit', e.target.value)}
                      className="w-full px-2 py-1 border border-gray-300 rounded text-sm"
                      placeholder="Unit"
                    />
                  </div>
                  <div className="col-span-2">
                    <input aria-label={`Component ${index + 1}: min price`}
                      type="number"
                      value={comp.minUnitPrice}
                      onChange={(e) => handleComponentChange(index, 'minUnitPrice', parseFloat(e.target.value))}
                      className="w-full px-2 py-1 border border-gray-300 rounded text-sm"
                      placeholder="Min Price"
                    />
                  </div>
                  <div className="col-span-2">
                    <input aria-label={`Component ${index + 1}: max price`}
                      type="number"
                      value={comp.maxUnitPrice}
                      onChange={(e) => handleComponentChange(index, 'maxUnitPrice', parseFloat(e.target.value))}
                      className="w-full px-2 py-1 border border-gray-300 rounded text-sm"
                      placeholder="Max Price"
                    />
                  </div>
                  <div className="col-span-1">
                    <Button 
                      type="button" 
                      variant="danger" 
                      size="sm"
                      onClick={() => removeComponent(index)}
                    >
                      Remove
                    </Button>
                  </div>
                </div>
              ))}
            </div>
            
            <div className="flex space-x-3">
              <Button type="submit" variant="primary">
                {editingBundle ? 'Update Bundle' : 'Create Bundle'}
              </Button>
              {editingBundle && (
                <Button 
                  type="button" 
                  variant="secondary"
                  onClick={() => {
                    setEditingBundle(null);
                    setShowCreateForm(false);
                  }}
                >
                  Cancel Edit
                </Button>
              )}
            </div>
          </form>
        </Card>
      )}

      <Card className="p-6">
        <h2 className="text-2xl font-bold mb-4">Existing Bundles</h2>
        
        <div className="overflow-x-auto">
          <table className="phone-cards min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Category</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Tier</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Components</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Price Range</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                {isAdmin && <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>}
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {bundles.map((bundle) => (
                <tr key={bundle.id} className="hover:bg-gray-50">
                  <td data-label="Name" className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm font-medium text-gray-900">{bundle.name}</div>
                  </td>
                  <td data-label="Category" className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-500">{categoryLabel(bundle.category)}</div>
                  </td>
                  <td data-label="Tier" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{bundle.tier}</td>
                  <td data-label="Components" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {bundle.components.length} components
                  </td>
                  <td data-label="Price Range" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    ₦{bundle.priceMinNgn?.toLocaleString() || '0'} - ₦{bundle.priceMaxNgn?.toLocaleString() || '∞'}
                  </td>
                  <td data-label="Status" className="px-6 py-4 whitespace-nowrap">
                    <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-md 
                      ${bundle.isActive ? 'bg-primary text-white' : 'bg-gray-200 text-gray-700'}`}>
                      {bundle.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  {isAdmin && (
                    <td data-label="Actions" className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <div className="flex space-x-2">
                        <Button 
                          variant="secondary" 
                          size="sm"
                          onClick={() => handleEdit(bundle)}
                        >
                          Edit
                        </Button>
                        <Button 
                          variant="danger" 
                          size="sm"
                          onClick={() => handleDelete(bundle.id)}
                        >
                          Delete
                        </Button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
              {bundles.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-6 py-4 text-center text-sm text-gray-500">
                    No bundles found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}