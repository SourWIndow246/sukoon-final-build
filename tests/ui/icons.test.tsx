// Sukoon's own icons: every name the screens build on is there, each is a few flat shapes on one
// 32 grid, and none of them is ever read out, because words always sit beside them.

import { render, screen } from '@testing-library/react-native';

import { ThemeProvider } from '../../src/theme/ThemeProvider';
import { tokens } from '../../src/theme/tokens';
import * as Icons from '../../src/ui/icons';
import { DRAWINGS, type IconDrawing } from '../../src/ui/icons/drawings';

// The list in the redesign's spec, "Shared contracts".
const NAMES =
  `HomeIcon FamilyIcon ChatIcon HistoryIcon SettingsIcon AiIcon PracticeIcon AddPersonIcon MicIcon MicOnIcon
  SpeakerOnIcon SpeakerOffIcon PrescriptionIcon PrescriptionAddIcon PrescriptionReadIcon DoctorPageIcon MedicineIcon
  BloodIcon AllergyIcon CameraIcon GalleryIcon KinIcon EyeIcon CallIcon HospitalIcon DoctorIcon TemperatureIcon
  WaterIcon WeightIcon HeightIcon LockIcon EditIcon SunIcon MoonIcon WeatherIcon SendIcon BackIcon ForwardIcon
  CheckIcon PlusIcon CloseIcon TrashIcon BackupIcon RestoreIcon LogoutIcon WarningIcon RetryIcon FlagIcon
  LanguageIcon TextSizeIcon SearchIcon FitIcon ZoomInIcon ZoomOutIcon FindMeIcon PartnerIcon ParentIcon ChildIcon
  SiblingIcon ListIcon TreeIcon ClockIcon BagIcon InfoIcon VaccineIcon ShareIcon`.split(/\s+/);

const all = Icons as unknown as Record<string, Icons.SukoonIcon>;
const drawings = Object.entries(DRAWINGS) as [string, IconDrawing][];

/** The drawn parts of the picture on screen, in order. */
function shapes(): { type: string; props: Record<string, unknown> }[] {
  const found: { type: string; props: Record<string, unknown> }[] = [];
  const walk = (node: unknown) => {
    if (Array.isArray(node)) return node.forEach(walk);
    if (typeof node !== 'object' || node === null) return;
    const { type, props, children } = node as { type: string; props: Record<string, unknown>; children?: unknown };
    found.push({ type, props });
    walk(children);
  };
  walk(screen.toJSON());
  return found;
}
const paths = () => shapes().filter((node) => node.type === 'RNSVGPath');

describe('the icon set', () => {
  it('has every icon the screens are built on', () => {
    expect(NAMES.filter((name) => all[name] === undefined)).toEqual([]);
  });

  it.each(NAMES)('draws %s in at most three shapes', async (name) => {
    const Icon = all[name];
    await render(<Icon color={tokens.color.dark.text} />);

    expect(paths().length).toBeGreaterThan(0);
    expect(paths().length).toBeLessThanOrEqual(3);
  });

  it('gives no two icons the same picture', () => {
    const pictures = drawings.map(([, d]) => `${d.line}|${d.solid}|${d.cut}`);
    expect(new Set(pictures).size).toBe(pictures.length);
  });

  it.each(drawings)('has no broken numbers in %s', (_name, drawing) => {
    const parts = [drawing, drawing.filled].flatMap((d) => (d ? [d.line, d.solid, d.cut] : [])).filter(Boolean);
    for (const part of parts) {
      expect(part).toMatch(/^M/);
      expect(part).not.toMatch(/NaN|undefined|Infinity/);
    }
  });
});

describe('an icon', () => {
  it('is hidden from screen readers', async () => {
    await render(<Icons.HomeIcon color={tokens.color.dark.text} />);

    const [picture] = shapes();
    expect(picture.props.accessibilityElementsHidden).toBe(true);
    expect(picture.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(screen.queryByRole('image')).toBeNull();
  });

  it('is drawn at the size it is given', async () => {
    await render(<Icons.HomeIcon color={tokens.color.dark.text} size={40} />);

    expect(JSON.stringify(shapes()[0].props)).toContain('"width":40');
  });

  it.each(['dark', 'light'] as const)('takes the text colour of the %s theme unless told otherwise', async (mode) => {
    const colours = () => JSON.stringify(paths().map((path) => [path.props.fill, path.props.stroke]));
    const themed = await render(
      <ThemeProvider initialMode={mode}>
        <Icons.EyeIcon />
      </ThemeProvider>,
    );
    const byTheme = colours();
    await themed.unmount();

    await render(<Icons.EyeIcon color={tokens.color[mode].text} />);
    expect(colours()).toBe(byTheme);
  });

  it('can give its solid part a second colour', async () => {
    const { text, accent } = tokens.color.light;
    await render(<Icons.EyeIcon color={text} accent={accent} />);
    const [line, solid] = paths();

    expect(line.props.stroke).not.toEqual(solid.props.fill);
  });

  it.each(['HomeIcon', 'FamilyIcon', 'ChatIcon', 'HistoryIcon', 'SettingsIcon'])(
    'draws %s heavier for the tab that is open',
    async (name) => {
      const Icon = all[name];
      const { unmount } = await render(<Icon color={tokens.color.dark.text} />);
      const plain = JSON.stringify(paths());
      await unmount();

      await render(<Icon color={tokens.color.dark.text} filled />);
      expect(JSON.stringify(paths())).not.toBe(plain);
    },
  );

  it('never crosses out the microphone that is listening', () => {
    // A slash or a cross means off, everywhere in the app.
    expect(DRAWINGS.micOn).not.toEqual(DRAWINGS.mic);
    expect(DRAWINGS.micOn.line).not.toMatch(/l-?\d+(\.\d+)? -?\d+(\.\d+)?/);
  });
});
