import { Global, Module } from '@nestjs/common';
import { AppConfigService } from './app-config.service';

/**
 * La configuration est lue par presque tous les modules (stockage, courriel,
 * facturation, limitation de débit…). Elle est globale pour éviter que chaque
 * module qui fournit un service technique doive répéter l'import.
 */
@Global()
@Module({
  providers: [AppConfigService],
  exports: [AppConfigService],
})
export class ConfigModule {}
