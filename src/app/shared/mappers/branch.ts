import {
  BranchDto,
  PosTerminalDto,
  PosTerminalRequest,
  SaveBranchRequest,
} from '../../core/models/branch/branch.dto';
import {
  Branch,
  BranchForm,
  Terminal,
  TerminalForm,
} from '../../features/branches/branches.models';

/** The API sends null for an empty optional field; the screens work with empty text. */
const text = (value: string | null): string => value ?? '';

/** The other way round: empty or blank text is sent as null. */
const orNull = (value: string): string | null => value.trim() || null;

export function toBranch(dto: BranchDto): Branch {
  return {
    id: dto.id,
    nameEn: dto.nameEn,
    nameAr: text(dto.nameAr),
    code: dto.code,
    city: text(dto.city),
    address: text(dto.address),
    phone: text(dto.phone),
    receiptHeader: text(dto.receiptHeader),
    isMain: dto.isMain,
    allowNegativeStock: dto.allowNegativeStock,
    active: dto.status === 'Active',
  };
}

/** What the form edits, from a loaded branch. */
export function toBranchForm(branch: Branch): BranchForm {
  const { id: _id, active: _active, ...form } = branch;
  return form;
}

/** The body of create and update. */
export function toSaveBranchRequest(form: BranchForm): SaveBranchRequest {
  return {
    code: form.code.trim(),
    nameEn: form.nameEn.trim(),
    nameAr: orNull(form.nameAr),
    city: orNull(form.city),
    address: orNull(form.address),
    phone: orNull(form.phone),
    receiptHeader: orNull(form.receiptHeader),
    allowNegativeStock: form.allowNegativeStock,
  };
}

export function toTerminal(dto: PosTerminalDto): Terminal {
  return {
    id: dto.id,
    branchId: dto.branchId,
    name: dto.name,
    deviceCode: dto.deviceCode,
    active: dto.status === 'Active',
  };
}

/** The body of create and update terminal (the branch goes in the query string). */
export function toTerminalRequest(form: TerminalForm): PosTerminalRequest {
  return { name: form.name.trim(), deviceCode: form.deviceCode.trim() };
}
