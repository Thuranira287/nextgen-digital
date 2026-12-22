import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
// passport-microsoft's typings export the strategy as a default-style export;
// see its @types package for the exact shape.
const MicrosoftStrategy = require('passport-microsoft').Strategy;

export interface OAuthProfile {
  provider: 'microsoft';
  providerId: string;
  email: string;
  fullName: string;
}

@Injectable()
export class MicrosoftOAuthStrategy extends PassportStrategy(MicrosoftStrategy, 'microsoft') {
  constructor(config: ConfigService) {
    super({
      clientID: config.get<string>('MICROSOFT_CLIENT_ID') || 'not-configured',
      clientSecret: config.get<string>('MICROSOFT_CLIENT_SECRET') || 'not-configured',
      callbackURL: config.get<string>('MICROSOFT_CALLBACK_URL') || 'http://localhost:3000/v1/auth/microsoft/callback',
      scope: ['user.read'],
    });
  }

  validate(_accessToken: string, _refreshToken: string, profile: any, done: (err: any, user?: any) => void) {
    const email = profile.emails?.[0]?.value || profile._json?.mail || profile._json?.userPrincipalName;
    if (!email) {
      return done(new Error('Microsoft account has no available email'), undefined);
    }
    const oauthProfile: OAuthProfile = {
      provider: 'microsoft',
      providerId: profile.id,
      email,
      fullName: profile.displayName || email,
    };
    done(null, oauthProfile);
  }
}
