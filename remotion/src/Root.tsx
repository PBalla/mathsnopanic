import React from 'react';
import {Composition, staticFile} from 'remotion';
import {Proto} from './Proto';
import tl from '../public/timeline.json';

export const FPS = 30;

export const Root: React.FC = () => {
  return (
    <>
      <Composition
        id="Proto"
        component={Proto}
        durationInFrames={Math.ceil(tl.total * FPS)}
        fps={FPS}
        width={1080}
        height={1920}
      />
    </>
  );
};

export const fontCss = `
@font-face { font-family: 'Fredoka'; font-weight: 700; src: url('${staticFile('fonts/fredoka-latin-700-normal.woff')}') format('woff'); }
@font-face { font-family: 'Fredoka'; font-weight: 600; src: url('${staticFile('fonts/fredoka-latin-600-normal.woff')}') format('woff'); }
`;
