import { SetMetadata } from '@nestjs/common';
import { Role } from '@prisma/client';

export const ROLES_KEY = 'roles';

/**
 * Restrict a route to one or more roles, e.g. @Roles(Role.ADMINISTRATOR, Role.SUPER_ADMIN)
 * Always combine with JwtAuthGuard + RolesGuard (see JwtRoles() convenience decorator).
 */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);
