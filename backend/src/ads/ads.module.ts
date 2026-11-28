import { Module } from "@nestjs/common";
import { ConsoleModule } from "../console/console.module";
import { AdsController } from "./ads.controller";
import { AdsService } from "./ads.service";

@Module({
  imports: [ConsoleModule],
  controllers: [AdsController],
  providers: [AdsService],
  exports: [AdsService],
})
export class AdsModule {}
