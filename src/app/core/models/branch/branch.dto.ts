export type BranchStatus = 'Active' | 'Inactive';

/** BranchDto. */
export interface BranchDto {
  id: string;
  tenantId: string;
  code: string;
  nameAr: string | null;
  nameEn: string;
  address: string | null;
  city: string | null;
  phone: string | null;
  isMain: boolean;
  status: BranchStatus;
  receiptHeader: string | null;
  allowNegativeStock: boolean;
  createdAt: string;
  updatedAt: string | null;
}

/**
 * Body of create and update branch (CreateBranchCommand, UpdateBranchCommand). The backend upper-cases
 * and trims the code. The main branch is not sent: the first branch of a business becomes main by
 * itself, and after that only setMain changes it. Create returns the new branch id.
 */
export interface SaveBranchRequest {
  code: string;
  nameAr: string | null;
  nameEn: string;
  address: string | null;
  city: string | null;
  phone: string | null;
  receiptHeader: string | null;
  allowNegativeStock: boolean;
}

/** PosTerminalDto. */
export interface PosTerminalDto {
  id: string;
  tenantId: string;
  branchId: string;
  name: string;
  deviceCode: string;
  status: BranchStatus;
  lastActiveAt: string | null;
}

/** Body of create and update terminal. The branch (and terminal) ids go in the query string. */
export interface PosTerminalRequest {
  name: string;
  deviceCode: string;
}
