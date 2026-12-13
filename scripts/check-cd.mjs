import { pathToFileURL } from 'node:url';

export function validateDeployment(env) {
  const errors = [];
  if (!/^[a-z0-9][a-z0-9.-]*$/i.test(env.DEPLOY_HOST || ''))
    errors.push('DEPLOY_HOST must be a server hostname or IPv4 address.');
  if (!/^[a-z_][a-z0-9_-]*$/i.test(env.DEPLOY_USER || ''))
    errors.push('DEPLOY_USER must be a Linux user.');
  if (
    !/^\d+$/.test(env.DEPLOY_PORT || '') ||
    Number(env.DEPLOY_PORT) < 1 ||
    Number(env.DEPLOY_PORT) > 65535
  )
    errors.push('DEPLOY_PORT must be between 1 and 65535.');
  if (
    !/^\/[a-z0-9_./-]+$/i.test(env.DEPLOY_PATH || '') ||
    env.DEPLOY_PATH === '/' ||
    env.DEPLOY_PATH.split('/').some((part) => part === '..' || part === '.')
  )
    errors.push(
      'DEPLOY_PATH must be an absolute application directory without spaces or dot segments.',
    );
  try {
    const url = new URL(env.APP_ORIGIN);
    if (
      url.protocol !== 'https:' ||
      url.origin !== env.APP_ORIGIN ||
      !/^[a-z0-9.-]+$/i.test(url.hostname)
    )
      throw new Error();
  } catch {
    errors.push('APP_ORIGIN must be your public HTTPS origin without a path or trailing slash.');
  }
  if (!/^ghcr\.io\/[a-z0-9._/-]+@sha256:[a-f0-9]{64}$/.test(env.RELEASE_IMAGE || ''))
    errors.push('RELEASE_IMAGE must identify a published GHCR image by digest.');
  if (!/-----BEGIN (?:OPENSSH |RSA |EC )?PRIVATE KEY-----/.test(env.DEPLOY_KEY || ''))
    errors.push('DEPLOY_SSH_KEY must contain your deployment private key.');
  if (!env.DEPLOY_KNOWN_HOSTS?.trim())
    errors.push('DEPLOY_KNOWN_HOSTS must contain your verified SSH host keys.');
  return errors;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const errors = validateDeployment(process.env);
  for (const error of errors) console.error(`FAIL: ${error}`);
  if (errors.length) process.exitCode = 1;
  else console.log('Deployment connection settings are valid. No credentials were printed.');
}
