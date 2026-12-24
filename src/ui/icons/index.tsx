import { memo, type ComponentType } from 'react';
import Svg, { Path } from 'react-native-svg';

import { useTheme } from '../../theme/ThemeProvider';
import { tokens } from '../../theme/tokens';
import { DRAWINGS, type Drawing, type IconDrawing, type IconName } from './drawings';

export type SukoonIconProps = {
  /** Width and height in dp. */
  size?: number;
  /** Defaults to the theme's text colour. */
  color?: string;
  /** A second colour for the solid part (the leaf, the fruit, the head). */
  accent?: string;
  /** The heavier drawing, for the tab that is open. Only the five tab icons have one. */
  filled?: boolean;
};

export type SukoonIcon = ComponentType<SukoonIconProps>;

const DEFAULT_SIZE = tokens.space[4];
const VIEW_BOX = '0 0 32 32';
const STROKE = 2.4;

type DrawnProps = { drawing: Drawing; size: number; color: string; accent?: string };

/** At most three nodes: strokes, solid parts, and solid parts with holes. */
function Drawn({ drawing, size, color, accent }: DrawnProps) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox={VIEW_BOX}
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {drawing.cut === undefined ? null : <Path d={drawing.cut} fill={color} fillRule="evenodd" />}
      {drawing.line === undefined ? null : (
        <Path
          d={drawing.line}
          fill="none"
          stroke={color}
          strokeWidth={drawing.weight ?? STROKE}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={drawing.dash}
        />
      )}
      {drawing.solid === undefined ? null : <Path d={drawing.solid} fill={accent ?? color} />}
    </Svg>
  );
}

function ThemedDrawn(props: Omit<DrawnProps, 'color'>) {
  const { c } = useTheme();
  return <Drawn {...props} color={c.text} />;
}

/** Every icon is a picture beside words, so all of them are hidden from screen readers. */
function icon(name: IconName): SukoonIcon {
  const drawing: IconDrawing = DRAWINGS[name];
  function Icon({ size = DEFAULT_SIZE, color, accent, filled = false }: SukoonIconProps) {
    const shape = filled && drawing.filled !== undefined ? drawing.filled : drawing;
    if (color === undefined) return <ThemedDrawn drawing={shape} size={size} accent={accent} />;
    return <Drawn drawing={shape} size={size} color={color} accent={accent} />;
  }
  Icon.displayName = `SukoonIcon(${name})`;
  return memo(Icon);
}

export const HomeIcon = icon('home');
export const FamilyIcon = icon('family');
export const ChatIcon = icon('chat');
export const HistoryIcon = icon('history');
export const SettingsIcon = icon('settings');

export const AiIcon = icon('ai');
export const PracticeIcon = icon('practice');
export const AddPersonIcon = icon('addPerson');
/** The microphone at rest. */
export const MicIcon = icon('mic');
/** The microphone while it listens. A slash always means off, so it never has one. */
export const MicOnIcon = icon('micOn');
export const SpeakerOnIcon = icon('speakerOn');
export const SpeakerOffIcon = icon('speakerOff');
export const PrescriptionIcon = icon('prescription');
export const PrescriptionAddIcon = icon('prescriptionAdd');
export const PrescriptionReadIcon = icon('prescriptionRead');
/** The page to show a doctor, on its way out of the phone. */
export const DoctorPageIcon = icon('doctorPage');
export const MedicineIcon = icon('medicine');
export const BloodIcon = icon('blood');
export const AllergyIcon = icon('allergy');
export const CameraIcon = icon('camera');
export const GalleryIcon = icon('gallery');
/** Runs in the family: two fruits on one stem, one of them marked. */
export const KinIcon = icon('kin');
export const EyeIcon = icon('eye');
export const CallIcon = icon('call');
export const HospitalIcon = icon('hospital');
export const DoctorIcon = icon('doctor');
export const TemperatureIcon = icon('temperature');
export const WaterIcon = icon('water');
export const WeightIcon = icon('weight');
export const HeightIcon = icon('height');
export const LockIcon = icon('lock');
export const EditIcon = icon('edit');
export const SunIcon = icon('sun');
export const MoonIcon = icon('moon');
export const WeatherIcon = icon('weather');
export const SendIcon = icon('send');
export const BackIcon = icon('back');
export const ForwardIcon = icon('forward');
export const CheckIcon = icon('check');
export const PlusIcon = icon('plus');
export const CloseIcon = icon('close');
export const TrashIcon = icon('trash');
/** A locked file on its way out of the phone; Restore is the same file coming in. */
export const BackupIcon = icon('backup');
export const RestoreIcon = icon('restore');
export const LogoutIcon = icon('logout');
export const WarningIcon = icon('warning');
export const RetryIcon = icon('retry');
export const FlagIcon = icon('flag');
export const LanguageIcon = icon('language');
export const TextSizeIcon = icon('textSize');
export const SearchIcon = icon('search');
export const FitIcon = icon('fit');
export const ZoomInIcon = icon('zoomIn');
export const ZoomOutIcon = icon('zoomOut');
export const FindMeIcon = icon('findMe');
export const PartnerIcon = icon('partner');
export const ParentIcon = icon('parent');
export const ChildIcon = icon('child');
export const SiblingIcon = icon('sibling');
export const ListIcon = icon('list');
export const TreeIcon = icon('tree');
export const ClockIcon = icon('clock');
export const BagIcon = icon('bag');
export const InfoIcon = icon('info');
export const VaccineIcon = icon('vaccine');
export const ShareIcon = icon('share');
