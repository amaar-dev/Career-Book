// React Native's URL implementation omits some URLSearchParams methods used
// by these providers. Work around that locally without replacing globals.
import implementation from 'whatwg-url-without-unicode';

function supportsProviderUrls() {
  try {
    const sample = new globalThis.URL('https://EXAMPLE.org/jobs?q=1');
    sample.searchParams.set('q', '2');
    return sample.hostname === 'example.org' && sample.search === '?q=2'
      && [...sample.searchParams.keys()][0] === 'q';
  } catch {
    return false;
  }
}

class MobileURL extends implementation.URL {
  constructor(value, base) {
    super(value, base);
    // The Unicode-free implementation preserves ASCII hostname case.
    const host = this.hostname.toLowerCase();
    if (host !== this.hostname) this.hostname = host;
  }
}

const native = supportsProviderUrls();
export const URL = native ? globalThis.URL : MobileURL;
export const URLSearchParams = native ? globalThis.URLSearchParams : implementation.URLSearchParams;
