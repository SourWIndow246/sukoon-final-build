/** @jest-environment node */
// The name the doctor's PDF is shared under: the relation, never the person's name, and the date.

import { reportFileName } from '../../src/export/reportName';

const NOV_3 = new Date(2026, 10, 3, 18, 0);

describe('reportFileName', () => {
  it('is Sukoon, the relation and the date', () => {
    expect(reportFileName('Papa', NOV_3)).toBe('Sukoon-Papa-2026-11-03.pdf');
  });

  it('turns spaces and slashes into dashes', () => {
    expect(reportFileName('Bade Papa', NOV_3)).toBe('Sukoon-Bade-Papa-2026-11-03.pdf');
    expect(reportFileName('Dad/Papa', NOV_3)).toBe('Sukoon-Dad-Papa-2026-11-03.pdf');
    expect(reportFileName(' ..\Mummy?* ', NOV_3)).toBe('Sukoon-Mummy-2026-11-03.pdf');
  });

  it('keeps a relation written in Hindi', () => {
    expect(reportFileName('माँ', NOV_3)).toBe('Sukoon-माँ-2026-11-03.pdf');
  });

  it('says Family when nothing usable is left', () => {
    expect(reportFileName('   ', NOV_3)).toBe('Sukoon-Family-2026-11-03.pdf');
    expect(reportFileName('???', NOV_3)).toBe('Sukoon-Family-2026-11-03.pdf');
  });

  it('keeps a long relation short', () => {
    expect(reportFileName('a'.repeat(200), NOV_3)).toBe(`Sukoon-${'a'.repeat(40)}-2026-11-03.pdf`);
  });
});
