/* NextGen Digital Hub — WebAuthn (passkey) browser helpers.
   Written directly against the native navigator.credentials API rather
   than pulling in a third-party bundle, matching the rest of this site's
   zero-dependency approach. The wire format (base64url-encoded buffers)
   matches what @simplewebauthn/server expects and returns on the API side. */
(function () {
  'use strict';

  function bufferToBase64url(buffer) {
    const bytes = new Uint8Array(buffer);
    let str = '';
    for (const b of bytes) str += String.fromCharCode(b);
    return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function base64urlToBuffer(base64url) {
    const base64 = base64url.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const str = atob(padded);
    const bytes = new Uint8Array(str.length);
    for (let i = 0; i < str.length; i++) bytes[i] = str.charCodeAt(i);
    return bytes.buffer;
  }

  function isSupported() {
    return typeof window !== 'undefined' && !!window.PublicKeyCredential;
  }

  /** Takes the JSON options from the server, runs navigator.credentials.create(), and returns a JSON-safe response to send back. */
  async function createPasskey(optionsJSON) {
    const publicKey = {
      ...optionsJSON,
      challenge: base64urlToBuffer(optionsJSON.challenge),
      user: { ...optionsJSON.user, id: base64urlToBuffer(optionsJSON.user.id) },
      excludeCredentials: (optionsJSON.excludeCredentials || []).map((c) => ({ ...c, id: base64urlToBuffer(c.id) })),
    };
    const credential = await navigator.credentials.create({ publicKey });
    return {
      id: credential.id,
      rawId: bufferToBase64url(credential.rawId),
      type: credential.type,
      response: {
        clientDataJSON: bufferToBase64url(credential.response.clientDataJSON),
        attestationObject: bufferToBase64url(credential.response.attestationObject),
        transports: credential.response.getTransports ? credential.response.getTransports() : undefined,
      },
      clientExtensionResults: credential.getClientExtensionResults(),
    };
  }

  /** Takes the JSON options from the server, runs navigator.credentials.get(), and returns a JSON-safe response to send back. */
  async function getPasskey(optionsJSON) {
    const publicKey = {
      ...optionsJSON,
      challenge: base64urlToBuffer(optionsJSON.challenge),
      allowCredentials: (optionsJSON.allowCredentials || []).map((c) => ({ ...c, id: base64urlToBuffer(c.id) })),
    };
    const credential = await navigator.credentials.get({ publicKey });
    return {
      id: credential.id,
      rawId: bufferToBase64url(credential.rawId),
      type: credential.type,
      response: {
        clientDataJSON: bufferToBase64url(credential.response.clientDataJSON),
        authenticatorData: bufferToBase64url(credential.response.authenticatorData),
        signature: bufferToBase64url(credential.response.signature),
        userHandle: credential.response.userHandle ? bufferToBase64url(credential.response.userHandle) : undefined,
      },
      clientExtensionResults: credential.getClientExtensionResults(),
    };
  }

  window.NGDH_WEBAUTHN = { isSupported, createPasskey, getPasskey };
})();
