import React from 'react';
import {Composition, staticFile} from 'remotion';
import {Proto} from './Proto';
import {Short, ShortProps} from './Short';
import tl from '../public/timeline.json';

export const FPS = 30;

export const Root: React.FC = () => {
  return (
    <>
      <Composition
        id="Short"
        component={Short as any}
        fps={FPS}
        width={1080}
        height={1920}
        durationInFrames={300}
        defaultProps={{id: 'none', total: 10, meta: {}, scenes: [], lines: []} as ShortProps}
        calculateMetadata={({props}: any) => ({durationInFrames: Math.max(1, Math.ceil((props as ShortProps).total * FPS))})}
      />
      <Composition id="Proto" component={Proto} durationInFrames={Math.ceil(tl.total * FPS)} fps={FPS} width={1080} height={1920} />
    </>
  );
};

export const fontCss = `
@font-face { font-family: 'Fredoka'; font-weight: 700; src: url('${staticFile('fonts/fredoka-latin-700-normal.woff')}') format('woff'); }
@font-face { font-family: 'Fredoka'; font-weight: 600; src: url('${staticFile('fonts/fredoka-latin-600-normal.woff')}') format('woff'); }
`;
