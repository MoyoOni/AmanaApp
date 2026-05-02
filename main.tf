terraform {
  required_version = ">= 1.5.0"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
  
  backend "s3" {
    # Backend config should be passed via CI/CD for different environments
    # e.g., -backend-config="key=amana/staging/terraform.tfstate"
  }
}

provider "aws" {
  region = var.aws_region
  
  default_tags {
    tags = {
      Project     = "Amana"
      Environment = var.environment
      ManagedBy   = "Terraform"
    }
  }
}

# ------------------------------------------------------------------------------
# E5: Environment Separation (VPC & Networking)
# ------------------------------------------------------------------------------
module "vpc" {
  source  = "terraform-aws-modules/vpc/aws"
  version = "~> 5.0"

  name = "amana-vpc-${var.environment}"
  cidr = var.vpc_cidr

  azs             = ["${var.aws_region}a", "${var.aws_region}b"]
  private_subnets = var.private_subnets
  public_subnets  = var.public_subnets

  enable_nat_gateway   = true
  single_nat_gateway   = var.environment != "production" # Save costs in staging
  enable_dns_hostnames = true
  enable_dns_support   = true
}

# ------------------------------------------------------------------------------
# E5 & E3: Isolated PostgreSQL Databases with automated backups
# ------------------------------------------------------------------------------
resource "aws_db_subnet_group" "default" {
  name       = "amana-db-subnet-${var.environment}"
  subnet_ids = module.vpc.private_subnets
}

resource "aws_db_instance" "postgres" {
  identifier = "amana-pg-${var.environment}"
  
  engine               = "postgres"
  engine_version       = "15.4"
  instance_class       = var.db_instance_class
  allocated_storage    = var.environment == "production" ? 100 : 20
  
  db_name              = "amana_${var.environment}"
  username             = var.db_username
  password             = var.db_password # Injected securely via KMS in CI/CD (E4)
  
  db_subnet_group_name   = aws_db_subnet_group.default.name
  vpc_security_group_ids = [aws_security_group.db_sg.id]
  
  # E3: Automated daily backups (30 days for Prod, 7 for Staging)
  backup_retention_period = var.environment == "production" ? 30 : 7
  backup_window           = "02:00-03:00"
  multi_az                = var.environment == "production"
  
  storage_encrypted   = true
  skip_final_snapshot = var.environment != "production"
}

# Network Security enforcing isolation
resource "aws_security_group" "db_sg" {
  name_prefix = "amana-db-sg-${var.environment}"
  vpc_id      = module.vpc.vpc_id

  ingress {
    from_port       = 5432
    to_port         = 5432
    protocol        = "tcp"
    security_groups = [aws_security_group.app_sg.id]
  }
}

resource "aws_security_group" "app_sg" {
  name_prefix = "amana-app-sg-${var.environment}"
  vpc_id      = module.vpc.vpc_id
}

resource "aws_security_group_rule" "app_ingress_alb" {
  type                     = "ingress"
  from_port                = var.app_port
  to_port                  = var.app_port
  protocol                 = "tcp"
  source_security_group_id = aws_security_group.alb_sg.id
  security_group_id        = aws_security_group.app_sg.id
}

# ------------------------------------------------------------------------------
# E7: Redis with persistence configured (AOF/RDB) via ElastiCache backups
# ------------------------------------------------------------------------------
resource "aws_elasticache_subnet_group" "default" {
  name       = "amana-redis-subnet-${var.environment}"
  subnet_ids = module.vpc.private_subnets
}

resource "aws_elasticache_replication_group" "redis" {
  replication_group_id          = "amana-redis-${var.environment}"
  description                   = "Amana Redis cluster"
  node_type                     = var.redis_node_type
  port                          = 6379
  subnet_group_name             = aws_elasticache_subnet_group.default.name
  security_group_ids            = [aws_security_group.redis_sg.id]
  automatic_failover_enabled    = var.environment == "production"
  num_cache_clusters            = var.environment == "production" ? 2 : 1
  
  # Persistence configuration (RDB backups equivalent)
  snapshot_retention_limit      = var.environment == "production" ? 7 : 1
  snapshot_window               = "03:00-04:00"
  
  at_rest_encryption_enabled    = true
  transit_encryption_enabled    = true
}

resource "aws_security_group" "redis_sg" {
  name_prefix = "amana-redis-sg-${var.environment}"
  vpc_id      = module.vpc.vpc_id

  ingress {
    from_port       = 6379
    to_port         = 6379
    protocol        = "tcp"
    security_groups = [aws_security_group.app_sg.id]
  }
}

# ------------------------------------------------------------------------------
# E8: CDN configured for PWA static assets (CloudFront + S3)
# ------------------------------------------------------------------------------
resource "aws_s3_bucket" "pwa_assets" {
  bucket = "amana-pwa-assets-${var.environment}"
}

resource "aws_s3_bucket_public_access_block" "pwa_assets" {
  bucket                  = aws_s3_bucket.pwa_assets.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_cloudfront_origin_access_control" "pwa" {
  name                              = "amana-pwa-oac-${var.environment}"
  description                       = "OAC for Amana PWA"
  origin_access_control_origin_type = "s3"
  signing_behavior                  = "always"
  signing_protocol                  = "sigv4"
}

resource "aws_cloudfront_distribution" "pwa_cdn" {
  enabled             = true
  is_ipv6_enabled     = true
  default_root_object = "index.html"

  origin {
    domain_name              = aws_s3_bucket.pwa_assets.bucket_regional_domain_name
    origin_id                = "S3-amana-pwa-assets"
    origin_access_control_id = aws_cloudfront_origin_access_control.pwa.id
  }

  default_cache_behavior {
    allowed_methods        = ["GET", "HEAD", "OPTIONS"]
    cached_methods         = ["GET", "HEAD", "OPTIONS"]
    target_origin_id       = "S3-amana-pwa-assets"
    viewer_protocol_policy = "redirect-to-https"

    forwarded_values {
      query_string = false
      cookies {
        forward = "none"
      }
    }
    
    min_ttl     = 0
    default_ttl = 3600
    max_ttl     = 86400
  }

  viewer_certificate {
    cloudfront_default_certificate = true
  }

  restrictions {
    geo_restriction {
      restriction_type = "none"
    }
  }
}

resource "aws_s3_bucket_policy" "pwa_assets" {
  bucket = aws_s3_bucket.pwa_assets.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Principal = {
          Service = "cloudfront.amazonaws.com"
        }
        Action   = "s3:GetObject"
        Resource = "${aws_s3_bucket.pwa_assets.arn}/*"
        Condition = {
          StringEquals = {
            "AWS:SourceArn" = aws_cloudfront_distribution.pwa_cdn.arn
          }
        }
      }
    ]
  })
}

# ------------------------------------------------------------------------------
# E1: Compute (ECS Fargate), Load Balancing (ALB), and DNS (Route53)
# ------------------------------------------------------------------------------

resource "aws_security_group" "alb_sg" {
  name_prefix = "amana-alb-sg-${var.environment}"
  vpc_id      = module.vpc.vpc_id

  ingress {
    from_port   = 80
    to_port     = 80
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  ingress {
    from_port   = 443
    to_port     = 443
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }
}

resource "aws_lb" "main" {
  name               = "amana-alb-${var.environment}"
  internal           = false
  load_balancer_type = "application"
  security_groups    = [aws_security_group.alb_sg.id]
  subnets            = module.vpc.public_subnets
}

resource "aws_lb_target_group" "api" {
  name        = "amana-api-tg-${var.environment}"
  port        = var.app_port
  protocol    = "HTTP"
  vpc_id      = module.vpc.vpc_id
  target_type = "ip"

  health_check {
    path                = "/api/v1/health"
    healthy_threshold   = 2
    unhealthy_threshold = 10
    timeout             = 5
    interval            = 30
  }
}

resource "aws_lb_listener" "https" {
  load_balancer_arn = aws_lb.main.arn
  port              = "443"
  protocol          = "HTTPS"
  ssl_policy        = "ELBSecurityPolicy-2016-08"
  certificate_arn   = aws_acm_certificate.domain.arn

  default_action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.api.arn
  }
}

resource "aws_ecs_cluster" "main" {
  name = "amana-cluster-${var.environment}"
}

resource "aws_iam_role" "ecs_task_execution_role" {
  name = "amana-ecs-execution-role-${var.environment}"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Action = "sts:AssumeRole"
      Effect = "Allow"
      Principal = { Service = "ecs-tasks.amazonaws.com" }
    }]
  })
}

resource "aws_iam_role_policy_attachment" "ecs_task_execution_role_policy" {
  role       = aws_iam_role.ecs_task_execution_role.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy"
}

resource "aws_ecs_task_definition" "api" {
  family                   = "amana-api-${var.environment}"
  network_mode             = "awsvpc"
  requires_compatibilities = ["FARGATE"]
  cpu                      = var.ecs_cpu
  memory                   = var.ecs_memory
  execution_role_arn       = aws_iam_role.ecs_task_execution_role.arn

  container_definitions = jsonencode([{
    name      = "amana-api"
    image     = var.api_image
    essential = true
    portMappings = [{
      containerPort = var.app_port
      hostPort      = var.app_port
    }]
    environment = [
      { name = "NODE_ENV", value = var.environment }
      # E4: Remaining env vars will be dynamically pulled via AWS Secrets Manager on boot!
    ]
    logConfiguration = {
      logDriver = "awslogs"
      options = {
        "awslogs-group"         = aws_cloudwatch_log_group.api_logs.name
        "awslogs-region"        = var.aws_region
        "awslogs-stream-prefix" = "ecs"
      }
    }
  }])
}

resource "aws_cloudwatch_log_group" "api_logs" {
  name              = "/ecs/amana-api-${var.environment}"
  retention_in_days = 30
}

resource "aws_ecs_service" "api" {
  name            = "amana-api-svc-${var.environment}"
  cluster         = aws_ecs_cluster.main.id
  task_definition = aws_ecs_task_definition.api.arn
  desired_count   = var.environment == "production" ? 2 : 1
  launch_type     = "FARGATE"

  # E13: Rolling deployment strategy configured
  deployment_controller {
    type = "ECS"
  }

  # E12 & E13: Automatically halt and rollback if new deployment fails health checks
  deployment_circuit_breaker {
    enable   = true
    rollback = true
  }

  deployment_maximum_percent         = 200
  deployment_minimum_healthy_percent = 100

  network_configuration {
    subnets          = module.vpc.private_subnets
    security_groups  = [aws_security_group.app_sg.id]
    assign_public_ip = false
  }

  load_balancer {
    target_group_arn = aws_lb_target_group.api.arn
    container_name   = "amana-api"
    container_port   = var.app_port
  }
}

data "aws_route53_zone" "main" {
  name         = var.domain_name
  private_zone = false
}

resource "aws_route53_record" "api" {
  zone_id = data.aws_route53_zone.main.zone_id
  name    = "api.${var.domain_name}"
  type    = "A"

  alias {
    name                   = aws_lb.main.dns_name
    zone_id                = aws_lb.main.zone_id
    evaluate_target_health = true
  }
}

resource "aws_acm_certificate" "domain" {
  domain_name       = "*.${var.domain_name}"
  validation_method = "DNS"
  lifecycle {
    create_before_destroy = true
  }
}