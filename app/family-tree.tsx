import { FamilyScreen } from '../src/family/FamilyScreen';

/**
 * The family tree on a page of its own, for a link from somewhere else. `focus` is the id of the
 * person to open at, and `trace` a condition to show.
 */
export default function FamilyTreeRoute() {
  return <FamilyScreen />;
}
