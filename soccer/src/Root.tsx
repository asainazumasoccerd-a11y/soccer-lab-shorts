import React from 'react';
import { Composition, Still } from 'remotion';
import { ThrowIn } from './ThrowIn';
import { Thumbnail } from './Thumbnail';
import timing from './timing/01-throwin.json';

const FPS = 30;
export const Root: React.FC = () => (
  <>
    <Composition id="ThrowIn" component={ThrowIn} width={1080} height={1920} fps={FPS}
      durationInFrames={Math.ceil(timing.duration * FPS)} />
    <Still id="ThrowInThumb" component={Thumbnail} width={1080} height={1920} />
  </>
);
