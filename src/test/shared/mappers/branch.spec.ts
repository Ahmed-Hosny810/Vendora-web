import { describe, expect, it } from 'vitest';
import { BranchDto, PosTerminalDto } from '../../../app/core/models/branch/branch.dto';
import {
  toBranch,
  toBranchForm,
  toTerminal,
  toTerminalRequest,
  toSaveBranchRequest,
} from '../../../app/shared/mappers/branch';

const dto: BranchDto = {
  id: 'b-1',
  tenantId: 't-1',
  code: 'NASR',
  nameAr: null,
  nameEn: 'Nasr City',
  address: null,
  city: 'Cairo',
  phone: null,
  isMain: true,
  status: 'Active',
  receiptHeader: null,
  allowNegativeStock: false,
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: null,
};

describe('toBranch', () => {
  it('turns null optional fields into empty text and the status into a flag', () => {
    expect(toBranch(dto)).toEqual({
      id: 'b-1',
      nameEn: 'Nasr City',
      nameAr: '',
      code: 'NASR',
      city: 'Cairo',
      address: '',
      phone: '',
      receiptHeader: '',
      isMain: true,
      allowNegativeStock: false,
      active: true,
    });
  });

  it('reads Inactive as not active', () => {
    expect(toBranch({ ...dto, status: 'Inactive' }).active).toBe(false);
  });
});

describe('branch requests', () => {
  const form = { ...toBranchForm(toBranch(dto)), nameAr: '  ', code: ' NASR ', phone: '0100' };

  it('toBranchForm drops the id and the active flag', () => {
    const result = toBranchForm(toBranch(dto));
    expect(result).not.toHaveProperty('id');
    expect(result).not.toHaveProperty('active');
  });

  it('sends blank optional text as null and trims the rest', () => {
    const request = toSaveBranchRequest(form);
    expect(request).toMatchObject({ code: 'NASR', nameAr: null, address: null, phone: '0100' });
  });

  it('never sends the main flag: the backend decides it', () => {
    expect(toSaveBranchRequest(form)).not.toHaveProperty('isMain');
  });
});

describe('terminals', () => {
  const terminal: PosTerminalDto = {
    id: 'x-1',
    tenantId: 't-1',
    branchId: 'b-1',
    name: 'Counter 1',
    deviceCode: 'POS-1',
    status: 'Inactive',
    lastActiveAt: null,
  };

  it('maps a terminal', () => {
    expect(toTerminal(terminal)).toEqual({
      id: 'x-1',
      branchId: 'b-1',
      name: 'Counter 1',
      deviceCode: 'POS-1',
      active: false,
    });
  });

  it('trims the request', () => {
    expect(toTerminalRequest({ branchId: 'b-1', name: ' Counter ', deviceCode: ' POS-1 ' })).toEqual({
      name: 'Counter',
      deviceCode: 'POS-1',
    });
  });
});
