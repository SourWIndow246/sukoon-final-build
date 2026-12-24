// Panning a big tree moves the window of squares by one row or column at a time. The squares that stay
// must not be picked and drawn again.

import { render } from '@testing-library/react-native';

import type { Drawn } from '../../src/family/drawn';
import * as art from '../../src/family/treeArt';
import { TreeSquares } from '../../src/family/TreeSquares';
import { ThemeProvider } from '../../src/theme/ThemeProvider';

const pieces: art.Piece[] = [{ d: 'M0 0h2000v2000H0Z', box: { x: 0, y: 0, width: 2000, height: 2000 }, tone: 'bark' }];
const drawn: Drawn = { raster: 1, level: 'full', left: 0, right: 1, top: 0, bottom: 1 };
const tree = (at: Drawn) => (
  <ThemeProvider>
    <TreeSquares pieces={pieces} drawn={at} />
  </ThemeProvider>
);

test('only the squares that come into the window are worked out', async () => {
  const spy = jest.spyOn(art, 'piecesIn');
  const screen = await render(tree(drawn));
  expect(spy).toHaveBeenCalledTimes(4);
  spy.mockClear();
  await screen.rerender(tree({ ...drawn, left: 1, right: 2 }));
  expect(spy).toHaveBeenCalledTimes(2);
  expect(screen.getAllByTestId('tree-square', { includeHiddenElements: true })).toHaveLength(4);
  spy.mockRestore();
});
