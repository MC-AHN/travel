import { randomUUID } from 'node:crypto';

class MemoryQuery {
  constructor(database, table) {
    this.database = database;
    this.table = table;
    this.action = 'select';
    this.values = null;
    this.filters = [];
    this.returnRows = false;
    this.rowLimit = null;
  }

  select(_columns, options = {}) {
    this.returnRows = this.action !== 'select' || options.count !== undefined;
    this.countRequested = options.count === 'exact';
    this.headOnly = options.head === true;
    return this;
  }

  insert(values) {
    this.action = 'insert';
    this.values = values;
    return this;
  }

  update(values) {
    this.action = 'update';
    this.values = values;
    return this;
  }

  delete() {
    this.action = 'delete';
    return this;
  }

  upsert(values) {
    this.action = 'upsert';
    this.values = values;
    return this;
  }

  eq(column, value) {
    this.filters.push(row => row[column] === value);
    return this;
  }

  gt(column, value) {
    this.filters.push(row => row[column] > value);
    return this;
  }

  in(column, values) {
    this.filters.push(row => values.includes(row[column]));
    return this;
  }

  order() {
    return this;
  }

  range() {
    return this;
  }

  or() {
    return this;
  }

  limit(count) {
    this.rowLimit = count;
    return this;
  }

  async maybeSingle() {
    const result = await this.execute();
    return { data: result.data?.[0] ?? null, error: result.error ?? null };
  }

  async single() {
    const result = await this.execute();
    return { data: result.data?.[0] ?? null, error: result.error ?? null };
  }

  then(resolve, reject) {
    return this.execute().then(resolve, reject);
  }

  async execute() {
    const rows = this.database.tables.get(this.table) ?? [];
    const matches = () => rows.filter(row => this.filters.every(filter => filter(row)));

    if (this.action === 'insert') {
      const inputs = Array.isArray(this.values) ? this.values : [this.values];
      const inserted = inputs.map(value => ({
        id: randomUUID(),
        created_at: new Date().toISOString(),
        ...(this.table === 'registration_drafts' ? { status: 'draft', payment_status: 'unpaid' } : {}),
        ...value
      }));
      rows.push(...inserted);
      this.database.tables.set(this.table, rows);
      return { data: this.returnRows ? inserted : null, error: null };
    }

    if (this.action === 'upsert') {
      const inputs = Array.isArray(this.values) ? this.values : [this.values];
      const inserted = inputs.map(value => {
        const conflict = rows.find(row =>
          (value.id !== undefined && row.id === value.id) ||
          (value.package_key !== undefined && row.package_key === value.package_key)
        );
        if (conflict) {
          Object.assign(conflict, value);
          return conflict;
        }
        const row = { id: randomUUID(), ...value };
        rows.push(row);
        return row;
      });
      this.database.tables.set(this.table, rows);
      return { data: this.returnRows ? inserted : null, error: null };
    }

    const selected = matches();
    if (this.action === 'update') {
      selected.forEach(row => Object.assign(row, this.values));
      return { data: this.returnRows ? selected : null, error: null };
    }

    if (this.action === 'delete') {
      this.database.tables.set(this.table, rows.filter(row => !selected.includes(row)));
      return { data: this.returnRows ? selected : null, error: null };
    }

    const limited = this.rowLimit === null ? selected : selected.slice(0, this.rowLimit);
    return {
      data: this.headOnly ? null : limited,
      count: this.countRequested ? selected.length : null,
      error: null
    };
  }
}

export function createMemorySupabase(seed = {}) {
  const tables = new Map(Object.entries(seed).map(([table, rows]) => [table, [...rows]]));
  return {
    tables,
    from(table) {
      return new MemoryQuery(this, table);
    },
    async rpc(name, args) {
      if (name !== 'update_registration_payment_status') {
        return { data: null, error: new Error(`Unknown RPC: ${name}`) };
      }
      const registrations = tables.get('registration_drafts') ?? [];
      const registration = registrations.find(row =>
        row.id === args.p_registration_id && row.status === 'submitted'
      );
      if (!registration) return { data: null, error: null };
      if (registration.payment_status === args.p_new_status &&
        (registration.proof_storage_path ?? null) === (args.p_proof_storage_path ?? null)) {
        return { data: { changed: false }, error: null };
      }
      Object.assign(registration, {
        payment_status: args.p_new_status,
        proof_storage_path: args.p_proof_storage_path ?? null,
        paid_at: args.p_new_status === 'paid' ? registration.paid_at ?? new Date().toISOString() : null,
        updated_by_admin_id: args.p_admin_user_id,
        updated_at: new Date().toISOString()
      });
      return { data: { changed: true }, error: null };
    }
  };
}
