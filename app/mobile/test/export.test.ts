import { describe, expect, it } from 'vitest';
import { exportFileName, exportText } from '../src/logic/exportFile';

describe('xuất file', () => {
  it('tên file chỉ gồm ký tự an toàn, theo ngày', () => {
    const n = exportFileName('2026-12-04T10:20:30.000Z');
    expect(n).toBe('pfm-export-2026-12-04.json');
    expect(n).toMatch(/^[\w.-]+$/);
  });
  it('nội dung là JSON đọc lại được', () => {
    const d = { a: 1, b: ['x'] };
    expect(JSON.parse(exportText(d))).toEqual(d);
  });
});
