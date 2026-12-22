import { ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { IS_PUBLIC_KEY } from '../decorators/current-user.decorator';

/**
 * Applied globally in AppModule (APP_GUARD). Every route requires a valid
 * access-token JWT unless explicitly marked @Public(). This "secure by
 * default" posture means a developer has to opt OUT of auth, not opt in —
 * the safer failure mode.
 */
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private reflector: Reflector) {
    super();
  }

  canActivate(context: ExecutionContext) {
    // The whole /graphql endpoint is public by design (see graphql/resolvers.ts).
    if (context.getType<'http' | 'graphql'>() === 'graphql') {
      return true;
    }

    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;
    return super.canActivate(context);
  }
}
