class Cache {
  constructor(defaultTtlMs = 300000) { // 5 mins
    this.store = new Map();
    this.defaultTtl = defaultTtlMs;
  }

  get(key) {
    const record = this.store.get(key);
    if (!record) return null;
    if (Date.now() > record.expiresAt) {
      this.store.delete(key);
      return null;
    }
    return record.value;
  }

  set(key, value, ttlMs = this.defaultTtl) {
    this.store.set(key, {
      value,
      expiresAt: Date.now() + ttlMs
    });
  }

  clear() {
    this.store.clear();
  }
}

module.exports = new Cache();
