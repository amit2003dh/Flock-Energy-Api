const axios = require('axios');
const crypto = require('crypto');

class UrjaClient {
  constructor(baseUrl = 'https://urja-ops.flockenergy.tech') {
    this.baseUrl = baseUrl.replace(/\/$/, '');
    this.sessionCookie = null;
    this.email = process.env.URJA_EMAIL || 'operator@urja.local';
    this.password = process.env.URJA_PASSWORD || 'urja-ops-2026';
    this.bulkExportCache = null;
  }

  // Logs into the legacy portal and saves the session cookie
  async login(email = this.email, password = this.password) {
    const payload = new URLSearchParams({ email, password }).toString();

    try {
      const res = await axios.post(`${this.baseUrl}/login`, payload, {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Origin': this.baseUrl,
          'Referer': `${this.baseUrl}/login`,
          'x-sveltekit-action': 'true'
        },
        maxRedirects: 0,
        validateStatus: (status) => status >= 200 && status < 400
      });

      const setCookie = res.headers['set-cookie'];
      if (!setCookie || setCookie.length === 0) {
        throw new Error('No set-cookie header returned from portal');
      }

      this.sessionCookie = setCookie[0].split(';')[0];
      return this.sessionCookie;
    } catch (err) {
      throw new Error(`Portal login failed: ${err.message}`);
    }
  }

  async ensureAuth() {
    if (!this.sessionCookie) {
      await this.login();
    }
  }

  // Wrapper around axios GET to handle cookies and auto-reauth on expired session
  async get(endpoint, extraHeaders = {}) {
    await this.ensureAuth();

    const headers = {
      'Cookie': this.sessionCookie,
      ...extraHeaders
    };

    try {
      const res = await axios.get(`${this.baseUrl}${endpoint}`, {
        headers,
        validateStatus: (status) => status < 500
      });

      // If session expired or redirected to login, attempt re-auth once
      if (res.status === 401 || res.status === 302 || (typeof res.data === 'string' && res.data.includes('/login'))) {
        await this.login();
        headers['Cookie'] = this.sessionCookie;
        return await axios.get(`${this.baseUrl}${endpoint}`, { headers });
      }

      return res;
    } catch (err) {
      throw new Error(`Failed GET ${endpoint}: ${err.message}`);
    }
  }

  async searchMeters(query = '', page = 1) {
    const res = await this.get(`/portal/meters/search?q=${encodeURIComponent(query)}&page=${page}`);
    return res.data;
  }

  async getMeterDetails(meterId) {
    // Look up from bulk export first for complete clean metadata
    try {
      const bulk = await this.exportMetersBulk(1);
      const meter = bulk.data?.find(m => m.meterId === meterId);
      if (meter) {
        return {
          meterId: meter.meterId,
          detail: {
            "Serial No": meter.serialNo,
            "Make": meter.make,
            "Phase Type": meter.phaseType,
            "Installation Status": meter.installStatus,
            "Installation Type": meter.installType || 'N/A',
            "Build": meter.build || 'N/A',
            "DT Code": meter.dtCode
          },
          hierarchy: meter.hierarchy
        };
      }
    } catch (e) {
      // Fallback
    }

    return { meterId, detail: {} };
  }

  async getMeterLocation(meterId) {
    const res = await this.get(`/portal/meters/${meterId}/geo`);
    return res.data;
  }

  async getMeterConsumption(meterId) {
    const res = await this.get(`/portal/meters/${meterId}/energy`);
    return res.data;
  }

  async getTransformers(page = 1) {
    const res = await this.get(`/portal/dts?page=${page}`);
    return res.data;
  }

  // Bulk export requires fetching a secret key and signing with HMAC SHA256
  async exportMetersBulk(page = 1) {
    const keyRes = await this.get('/portal/keys');
    const secret = keyRes.data?.data?.signingSecret;
    if (!secret) {
      throw new Error('Signing secret not found in /portal/keys');
    }

    const timestamp = String(Math.floor(Date.now() / 1000));
    const queryStr = `page=${page}`;
    const message = `GET\n/portal/export\n${queryStr}\n${timestamp}`;

    const signature = crypto
      .createHmac('sha256', secret)
      .update(message)
      .digest('hex');

    const exportRes = await this.get(`/portal/export?${queryStr}`, {
      'x-timestamp': timestamp,
      'x-signature': signature
    });

    return exportRes.data;
  }
}

module.exports = new UrjaClient();
