import { memo, useMemo, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { useTheme } from '../theme/ThemeProvider';
import type { Palette } from '../theme/tokens';
import type { Box } from './banyan';
import { squaresOf, type Drawn, type Square } from './drawn';
import { mixed, piecesIn, type Piece } from './treeArt';

/** An Svg is a picture of a fixed size. This draws it finer than its place, so it stays sharp when the tree is made bigger. */
export function Fine({ width, height, raster, children }: { width: number; height: number; raster: number; children: (scale: number) => ReactNode }) {
  return (
    <View pointerEvents="none" style={{ width, height }}>
      <View style={[styles.fine, { width: width * raster, height: height * raster, transform: [{ scale: 1 / raster }] }]}>{children(raster)}</View>
    </View>
  );
}

const FAINT = 0.6;
const colourOf = ({ tone, faint }: Piece, c: Palette) => {
  if (tone === 'gap') return c.bg;
  // A groove is seen on the trunk, a hanging root in front of the page.
  return faint ? mixed(c[tone], tone === 'barkShade' ? c.bark : c.bg, FAINT) : c[tone];
};

type SquareProps = { square: Square; pieces: readonly Piece[]; raster: number };

// The squares are listed afresh each time the window moves: the same place at the same fineness is the
// same square, and is left as it is.
const sameSquare = (a: SquareProps, b: SquareProps) => a.square.key === b.square.key && a.pieces === b.pieces && a.raster === b.raster;

const OneSquare = memo(function OneSquare({ square, pieces, raster }: SquareProps) {
  const { c } = useTheme();
  // Each reaches one dot over its neighbours, so no seam shows between them.
  const lap = 1 / raster;
  const box = useMemo(
    () => ({ ...square, x: square.x - lap, y: square.y - lap, width: square.width + lap * 2, height: square.height + lap * 2 }),
    [square, lap],
  );
  const own = useMemo(() => piecesIn(pieces, box), [pieces, box]);
  if (own.length === 0) return null;
  return (
    <View style={[styles.square, { left: box.x, top: box.y }]} testID="tree-square">
      <Fine width={box.width} height={box.height} raster={raster}>
        {(s) => (
          <Svg width={box.width * s} height={box.height * s} viewBox={`${box.x} ${box.y} ${box.width} ${box.height}`}>
            {own.map((piece, i) => (
              <Path
                key={i}
                d={piece.d}
                fill={piece.line === undefined ? colourOf(piece, c) : 'none'}
                stroke={piece.line === undefined ? undefined : colourOf(piece, c)}
                strokeWidth={piece.line}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray={piece.dots && piece.line !== undefined ? [0.1, piece.line * 1.8] : undefined}
              />
            ))}
          </Svg>
        )}
      </Fine>
    </View>
  );
}, sameSquare);

/** A layer of the tree, as the squares near the window that have something in them. */
export const TreeSquares = memo(function TreeSquares({ pieces, drawn }: { pieces: readonly Piece[]; drawn: Drawn }) {
  const squares = useMemo(() => squaresOf(drawn), [drawn]);
  return (
    <>
      {squares.map((square) => (
        <OneSquare key={square.key} square={square} pieces={pieces} raster={drawn.raster} />
      ))}
    </>
  );
});

type RisingProps = {
  /** The part of the tree the layer covers. */
  area: Box;
  /** Everything above this height (in tree units) is still hidden. It goes up from the roots. */
  line: SharedValue<number>;
  children: ReactNode;
  testID?: string;
};

/**
 * Shows a layer from the ground up: a window slides up while what is in it stays where it is. Nothing
 * is drawn again for it, however big the family, so wood seems to grow and a line to run up it.
 */
export function Rising({ area, line, children, testID }: RisingProps) {
  const { x, y, width, height } = area;
  const frame = useAnimatedStyle(() => ({ transform: [{ translateY: Math.min(Math.max(line.get() - y, 0), height) }] }));
  const still = useAnimatedStyle(() => ({ transform: [{ translateY: -Math.min(Math.max(line.get() - y, 0), height) }] }));
  return (
    <Animated.View pointerEvents="none" style={[styles.frame, { left: x, top: y, width, height }, frame]} testID={testID}>
      <Animated.View style={[styles.inside, { width, height }, still]}>
        <View style={{ position: 'absolute', left: -x, top: -y }}>{children}</View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fine: { transformOrigin: 'top left' },
  square: { position: 'absolute' },
  frame: { position: 'absolute', overflow: 'hidden' },
  inside: { position: 'absolute', left: 0, top: 0 },
});
