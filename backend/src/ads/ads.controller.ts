import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  Patch,
  Post,
  Query,
  Res,
  Sse,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import type { Response } from "express";
import { memoryStorage } from "multer";
import { map, type Observable } from "rxjs";
import { MAX_AD_IMAGE_BYTES } from "./ads.storage";
import { AdsService, type AdInput } from "./ads.service";
import { isDisplayScreen, type AdsEvent } from "./ads.types";

function bearer(authorization?: string) {
  return authorization?.replace(/^Bearer\s+/i, "").trim() || "";
}

@Controller("ads")
export class AdsController {
  constructor(private readonly ads: AdsService) {}

  /** HQ manager list. Read access requires a console session. */
  @Get()
  list(@Headers("authorization") authorization?: string) {
    return this.ads.authorize(bearer(authorization)).then(() => this.ads.list());
  }

  @Post()
  save(
    @Body() body: AdInput,
    @Headers("authorization") authorization?: string,
  ) {
    return this.ads.save(body ?? {}, bearer(authorization));
  }

  @Patch(":id")
  update(
    @Param("id") id: string,
    @Body() body: AdInput,
    @Headers("authorization") authorization?: string,
  ) {
    return this.ads.save({ ...(body ?? {}), id }, bearer(authorization));
  }

  @Delete(":id")
  remove(
    @Param("id") id: string,
    @Headers("authorization") authorization?: string,
  ) {
    return this.ads.remove(id, bearer(authorization));
  }

  @Post(":id/image")
  @UseInterceptors(
    FileInterceptor("file", {
      storage: memoryStorage(),
      limits: { fileSize: MAX_AD_IMAGE_BYTES, files: 1 },
    }),
  )
  upload(
    @Param("id") id: string,
    @UploadedFile() file: Express.Multer.File,
    @Headers("authorization") authorization?: string,
  ) {
    return this.ads.uploadImage(id, file, bearer(authorization));
  }

  /** Public image route so unauthenticated tills and kiosks can render ads. */
  @Get("image/:id")
  async image(
    @Param("id") id: string,
    @Res({ passthrough: true }) response: Response,
  ) {
    const { record, buffer } = await this.ads.getImage(id);
    response.setHeader("Content-Type", record.mimeType ?? "application/octet-stream");
    response.setHeader("Content-Length", buffer.length);
    response.setHeader("Cache-Control", "public, max-age=300");
    response.setHeader("X-Content-Type-Options", "nosniff");
    return buffer;
  }

  /** Screens call this to resolve what should be displayed right now. */
  @Get("resolve")
  resolve(@Query("screen") screen?: string) {
    const target = screen || "pos";
    if (!isDisplayScreen(target)) {
      throw new BadRequestException("screen must be pos or price-check");
    }
    return this.ads.resolve(target);
  }

  @Sse("stream")
  stream(): Observable<{ data: AdsEvent }> {
    return this.ads.stream().pipe(map((data) => ({ data })));
  }
}
