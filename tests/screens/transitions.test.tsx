// How the real root layout moves from page to page: start-up pages and the tabs take over in place, forms come
// up from below, everything else slides in from the side, and with reduce motion nothing moves.

import { act } from '@testing-library/react-native';
import { router, Slot } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';
import { Text } from 'react-native';

import Layout from '../../app/_layout';

let mockReduced = false;
jest.mock('../../src/ui/useReduceMotion', () => ({ useReduceMotion: () => mockReduced }));
jest.mock('expo-font', () => ({ useFonts: () => [true, null] }));
jest.mock('expo-secure-store', () => jest.requireActual('../i18n/fakeSecureStore').secureStoreMock);
jest.mock('../../src/auth/RouteGuard', () => ({ RouteGuard: ({ children }: { children: unknown }) => children }));
jest.mock('../../src/auth/SessionProvider', () => ({
  SessionProvider: ({ children }: { children: unknown }) => children,
  useSession: () => ({ userId: null, loading: false }),
}));
jest.mock('../../src/db/DbProvider', () => ({ DbProvider: ({ children }: { children: unknown }) => children }));

const Page = () => <Text>A page</Text>;
const routes = {
  _layout: Layout,
  index: Page,
  consent: Page,
  'sign-in': Page,
  '(tabs)/_layout': () => <Slot />,
  '(tabs)/home': Page,
  'chat/[memberId]': Page,
  'result/[checkinId]': Page,
  'member/[id]': Page,
  'member/edit': Page,
  'prescription/[id]': Page,
  'prescription/new': Page,
  'prescription/edit': Page,
  'family-tree': Page,
};

type Node = { type: string; props: Record<string, unknown>; children: (Node | string)[] | null };
const all = (node: Node): Node[] => [node, ...(node.children ?? []).flatMap((child) => (typeof child === 'string' ? [] : all(child)))];

/** How the page on top came in. */
async function movedTo(path: string) {
  await renderRouter(routes, { initialUrl: '/' });
  await act(async () => router.push(path as never));
  const tree = [screen.toJSON()].flat() as unknown as Node[];
  const pages = tree.flatMap(all).filter((node) => 'stackAnimation' in node.props);
  return pages[pages.length - 1].props.stackAnimation;
}

afterEach(() => {
  mockReduced = false;
});

it.each([
  ['/consent', 'fade'],
  ['/sign-in', 'fade'],
  ['/home', 'fade'],
  ['/member/edit', 'slide_from_bottom'],
  ['/prescription/new', 'slide_from_bottom'],
  ['/prescription/edit', 'slide_from_bottom'],
  ['/chat/papa', 'ios_from_right'],
  ['/result/c1', 'ios_from_right'],
  ['/member/papa', 'ios_from_right'],
  ['/family-tree', 'ios_from_right'],
])('%s comes in with %s', async (path, animation) => {
  expect(await movedTo(path)).toBe(animation);
});

it.each(['/home', '/member/edit', '/chat/papa'])('%s only appears with reduce motion', async (path) => {
  mockReduced = true;
  expect(await movedTo(path)).toBe('none');
});
