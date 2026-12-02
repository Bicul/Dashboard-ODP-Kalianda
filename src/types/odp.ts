export type CustomerStatus = 'ACTIVE' | 'TERMINATED';

export interface CustomerRecord {
  _id: string;
  _sheetRow?: number;
  BP_FULLNAME: string;
  STATUS: CustomerStatus;
  NAMA_KE_2?: string;
  ORD?: string;
  NO_SIA?: string;
  NO_SN?: string;
  'Kode DP': string;
  'Port DP': string;
  'Panjang Kabel': string;
  Layanan: string;
  'Tiang Listrik': string;
  'Tiang Provider'?: string;
}

export interface PortDuplicateGroup {
  key: string;
  kodeDp: string;
  portNumber: number;
  records: CustomerRecord[];
  activeCount: number;
  terminatedCount: number;
  severity: 'critical' | 'warning';
}

export interface SnDuplicateGroup {
  sn: string;
  records: CustomerRecord[];
  activeCount: number;
  terminatedCount: number;
}

export interface DpSummary {
  kodeDp: string;
  active: number;
  terminated: number;
  usedPorts: number;
  reclaimablePorts: number;
  availablePorts: number;
  totalCableLength: number;
  avgCableLength: number;
  dominantTiang: string;
  tiangCounts: Record<string, number>;
  portMap: Record<number, CustomerRecord>;
  activePortMap: Record<number, CustomerRecord>;
  terminatedHistoryMap: Record<number, CustomerRecord[]>;
  portRecordsMap: Record<number, CustomerRecord[]>;
  customers: CustomerRecord[];
}

export interface GlobalStats {
  totalOdp: number;
  fullOdp: number;
  almostFullOdp: number;
  availableOdp: number;
  totalCustomers: number;
  activeCustomers: number;
  terminatedCustomers: number;
  reclaimablePortTotal: number;
  totalCableMeters: number;
  totalPortsCapacity: number;
  duplicatePortCount: number;
  duplicateSnCount: number;
  criticalDuplicateCount: number;
  layananCounts: Record<string, number>;
}

export interface SyncConfig {
  dataSourceUrl: string;
  appsScriptUrl: string;
  enableRemotePost: boolean;
  postContentType: 'text/plain' | 'application/json';
}

export interface SyncLogEntry {
  id: string;
  timestamp: string;
  method: 'GET' | 'POST' | 'FILE';
  action: string;
  target: string;
  outcome: 'success' | 'warning' | 'error';
  detail: string;
}

export type AppView = 'overview' | 'matrix' | 'table' | 'duplicates' | 'sync' | 'access';

export type DrawerTab = 'add' | 'status';

export type UserRole = 'admin' | 'karyawan';

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  active: boolean;
  requiresPassword: boolean;
  passwordHash?: string;
  createdAt: string;
  updatedAt: string;
}
