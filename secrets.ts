import { Logger } from '@nestjs/common';
import { SecretsManagerClient, GetSecretValueCommand } from '@aws-sdk/client-secrets-manager';

export async function loadExternalSecrets(): Promise<void> {
  const logger = new Logger('SecretsManager');
  
  // Only load from AWS Secrets Manager in staging and production
  const isLocal = process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'test' || !process.env.NODE_ENV;
  if (isLocal) {
    logger.log('Local environment detected, relying on local .env files.');
    return;
  }

  const secretName = process.env.AWS_SECRET_NAME || 'amana/production/secrets';
  const region = process.env.AWS_REGION || 'eu-west-1';

  try {
    logger.log(`Fetching remote secrets from AWS Secrets Manager [${secretName}]...`);
    
    const client = new SecretsManagerClient({ region });
    const response = await client.send(
      new GetSecretValueCommand({
        SecretId: secretName,
        VersionStage: 'AWSCURRENT',
      })
    );

    if (response.SecretString) {
      const secrets = JSON.parse(response.SecretString) as Record<string, string>;
      
      for (const [key, value] of Object.entries(secrets)) {
        // Inject safely into memory, allowing ECS overrides if needed
        if (!process.env[key]) {
          process.env[key] = value;
        }
      }
      
      logger.log('✅ Successfully injected KMS-encrypted secrets into memory.');
    }
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    logger.error(`CRITICAL (E4): Failed to load AWS Secrets Manager data - ${msg}`);
    
    // Production must instantly crash if it fails to securely load its keys
    if (process.env.NODE_ENV === 'production') {
      throw new Error(`Boot sequence aborted. Missing mandatory production secrets: ${msg}`);
    }
  }
}