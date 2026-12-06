import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';

import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { EmailVerifiedRequired } from '../../common/decorators/email-verified.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import {
  AddShortlistItemDto,
  CreateShortlistDto,
  OrganizationQueryDto,
  RenameShortlistDto,
  SavedProfilesQueryDto,
  addShortlistItemSchema,
  createShortlistSchema,
  organizationQuerySchema,
  renameShortlistSchema,
  savedProfilesQuerySchema,
} from './dto/saved-profiles.dto';
import { SavedProfilesService } from './saved-profiles.service';

type AuthenticatedUser = { id: string };

@Controller('discovery')
@Roles(UserRole.AGENCE)
@EmailVerifiedRequired()
export class SavedProfilesController {
  constructor(private readonly savedProfiles: SavedProfilesService) {}

  @Get('favorites')
  async listFavorites(
    @CurrentUser() user: AuthenticatedUser,
    @Query(new ZodValidationPipe(savedProfilesQuerySchema)) query: SavedProfilesQueryDto,
  ) {
    return this.savedProfiles.listFavorites(user.id, query);
  }

  @Put('favorites/:profileId')
  async addFavorite(
    @CurrentUser() user: AuthenticatedUser,
    @Param('profileId') profileId: string,
    @Query(new ZodValidationPipe(organizationQuerySchema)) query: OrganizationQueryDto,
  ) {
    return this.savedProfiles.addFavorite(user.id, profileId, query);
  }

  @Delete('favorites/:profileId')
  async removeFavorite(
    @CurrentUser() user: AuthenticatedUser,
    @Param('profileId') profileId: string,
    @Query(new ZodValidationPipe(organizationQuerySchema)) query: OrganizationQueryDto,
  ) {
    return this.savedProfiles.removeFavorite(user.id, profileId, query);
  }

  @Get('shortlists')
  async listShortlists(
    @CurrentUser() user: AuthenticatedUser,
    @Query(new ZodValidationPipe(organizationQuerySchema)) query: OrganizationQueryDto,
  ) {
    return this.savedProfiles.listShortlists(user.id, query);
  }

  @Post('shortlists')
  async createShortlist(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(createShortlistSchema)) body: CreateShortlistDto,
  ) {
    return this.savedProfiles.createShortlist(user.id, body);
  }

  @Get('shortlists/:shortlistId')
  async getShortlist(
    @CurrentUser() user: AuthenticatedUser,
    @Param('shortlistId') shortlistId: string,
    @Query(new ZodValidationPipe(organizationQuerySchema)) query: OrganizationQueryDto,
  ) {
    return this.savedProfiles.getShortlist(user.id, shortlistId, query);
  }

  @Post('shortlists/:shortlistId/rename')
  async renameShortlist(
    @CurrentUser() user: AuthenticatedUser,
    @Param('shortlistId') shortlistId: string,
    @Body(new ZodValidationPipe(renameShortlistSchema)) body: RenameShortlistDto,
  ) {
    return this.savedProfiles.renameShortlist(user.id, shortlistId, body);
  }

  @Delete('shortlists/:shortlistId')
  @HttpCode(204)
  async deleteShortlist(
    @CurrentUser() user: AuthenticatedUser,
    @Param('shortlistId') shortlistId: string,
  ) {
    await this.savedProfiles.deleteShortlist(user.id, shortlistId);
  }

  @Post('shortlists/:shortlistId/items')
  async addShortlistItem(
    @CurrentUser() user: AuthenticatedUser,
    @Param('shortlistId') shortlistId: string,
    @Body(new ZodValidationPipe(addShortlistItemSchema)) body: AddShortlistItemDto,
  ) {
    return this.savedProfiles.addShortlistItem(user.id, shortlistId, body);
  }

  @Delete('shortlists/:shortlistId/items/:profileId')
  @HttpCode(204)
  async removeShortlistItem(
    @CurrentUser() user: AuthenticatedUser,
    @Param('shortlistId') shortlistId: string,
    @Param('profileId') profileId: string,
  ) {
    await this.savedProfiles.removeShortlistItem(user.id, shortlistId, profileId);
  }
}
