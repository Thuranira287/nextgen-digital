import { BadRequestException, Controller, Post, Query, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { CurrentUser, AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { StorageService } from './storage.service';

const ALLOWED_FOLDERS = new Set(['avatars', 'blog-covers']);

@Controller('storage')
export class StorageController {
  constructor(private storageService: StorageService) {}

  /**
   * Any authenticated user can upload an avatar; blog cover images are
   * only meaningfully used by staff who also hold the separate @Roles
   * guard on the blog endpoints that consume the resulting URL — this
   * endpoint itself stays open to any authenticated user for simplicity,
   * since an unused Cloudinary asset from a non-staff account is harmless.
   * `folder` is checked against an allowlist so it can't be used to write
   * arbitrary paths in the Cloudinary account.
   */
  @Post('upload')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024 } }))
  async upload(@UploadedFile() file: Express.Multer.File, @Query('folder') folder: string, @CurrentUser() user: AuthenticatedUser) {
    if (!file) throw new BadRequestException('No file provided');
    const safeFolder = ALLOWED_FOLDERS.has(folder) ? folder : 'misc';
    return this.storageService.uploadImage(file, safeFolder);
  }
}
