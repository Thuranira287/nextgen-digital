import { SetMetadata, createParamDecorator, ExecutionContext } from '@nestjs/common';

export interface AuthenticatedUser {
  userId: string;
  email: string;
  role: string;
}

/** Injects the authenticated user (from the validated JWT) into a controller method. */
export const CurrentUser = createParamDecorator((_data: unknown, ctx: ExecutionContext): AuthenticatedUser => {
  const request = ctx.switchToHttp().getRequest();
  return request.user;
});

export const IS_PUBLIC_KEY = 'isPublic';

/** Marks a route as not requiring authentication (used sparingly — login, register, cert verification, webhooks). */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
