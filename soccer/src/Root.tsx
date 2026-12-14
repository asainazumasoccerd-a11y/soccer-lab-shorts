import React from 'react';
import { Composition, Still } from 'remotion';
import { ThrowIn } from './ThrowIn';
import { Thumbnail } from './Thumbnail';
import { Offside } from './Offside';
import { ThumbnailOffside } from './ThumbnailOffside';
import timing01 from './timing/01-throwin.json';
import timing02 from './timing/02-offside.json';

const FPS = 30;
export const Root: React.FC = () => (
  <>
    <Composition id="ThrowIn" component={ThrowIn} width={1080} height={1920} fps={FPS}
      durationInFrames={Math.ceil(timing01.duration * FPS)} />
    <Still id="ThrowInThumb" component={Thumbnail} width={1080} height={1920} />
    <Composition id="Offside" component={Offside} width={1080} height={1920} fps={FPS}
      durationInFrames={Math.ceil(timing02.duration * FPS)} />
    <Still id="OffsideThumb" component={ThumbnailOffside} width={1080} height={1920} />
  </>
);
