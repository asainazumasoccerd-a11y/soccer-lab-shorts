import React from 'react';
import { Composition, Still } from 'remotion';
import { ThrowIn } from './ThrowIn';
import { Thumbnail } from './Thumbnail';
import { Offside } from './Offside';
import { ThumbnailOffside } from './ThumbnailOffside';
import timing01 from './timing/01-throwin.json';
import timing02 from './timing/02-offside.json';
import { Dango } from './Dango';
import { ThumbnailDango } from './ThumbnailDango';
import timing03 from './timing/03-dango.json';
import { Handball } from './Handball';
import { ThumbnailHandball } from './ThumbnailHandball';
import timing04 from './timing/04-handball.json';
import { ParentVoice } from './ParentVoice';
import { ThumbnailParentVoice } from './ThumbnailParentVoice';
import timing05 from './timing/05-parent-voice.json';
import { Mirror } from './Mirror';
import { ThumbnailMirror } from './ThumbnailMirror';
import timing06 from './timing/06-mirror.json';
import { Backpass } from './Backpass';
import { ThumbnailBackpass } from './ThumbnailBackpass';
import timing07 from './timing/07-backpass.json';
import { SideGate } from './SideGate';
import { ThumbnailSideGate } from './ThumbnailSideGate';
import timing08 from './timing/08-sidegate.json';
import { Line } from './Line';
import { ThumbnailLine } from './ThumbnailLine';
import timing09 from './timing/09-line.json';
import { LineGoal } from './LineGoal';
import { ThumbnailLineGoal } from './ThumbnailLineGoal';
import timing10 from './timing/10-linegoal.json';
import { EightOffside } from './EightOffside';
import { ThumbnailEightOffside } from './ThumbnailEightOffside';
import timing11 from './timing/11-8aside-offside.json';
import { GoalKick } from './GoalKick';
import { ThumbnailGoalKick } from './ThumbnailGoalKick';
import timing12 from './timing/12-goalkick.json';
import { ThreeV3 } from './ThreeV3';
import { ThumbnailThreeV3 } from './ThumbnailThreeV3';
import timing13 from './timing/13-3v3.json';
import { CornerKick } from './CornerKick';
import { ThumbnailCornerKick } from './ThumbnailCornerKick';
import timing14 from './timing/14-cornerkick.json';
import { PenaltyGk } from './PenaltyGk';
import { ThumbnailPenaltyGk } from './ThumbnailPenaltyGk';
import timing15 from './timing/15-penalty-gk.json';
import { FreeZone } from './FreeZone';
import { ThumbnailFreeZone } from './ThumbnailFreeZone';
import timing16 from './timing/16-freezone.json';
import { Film, ThumbV2, DUR as V2_DUR } from './v2/Film';
import { DUR as V17_DUR, FilmV17, ThumbV17 } from './v17/Film';

const FPS = 30;
export const Root: React.FC = () => (
  <>
    <Composition id="ThrowIn" component={ThrowIn} width={1080} height={1920} fps={FPS}
      durationInFrames={Math.ceil(timing01.duration * FPS)} />
    <Still id="ThrowInThumb" component={Thumbnail} width={1080} height={1920} />
    <Composition id="Offside" component={Offside} width={1080} height={1920} fps={FPS}
      durationInFrames={Math.ceil(timing02.duration * FPS)} />
    <Still id="OffsideThumb" component={ThumbnailOffside} width={1080} height={1920} />
    <Composition id="Dango" component={Dango} width={1080} height={1920} fps={FPS}
      durationInFrames={Math.ceil(timing03.duration * FPS)} />
    <Still id="DangoThumb" component={ThumbnailDango} width={1080} height={1920} />
    <Composition id="Handball" component={Handball} width={1080} height={1920} fps={FPS}
      durationInFrames={Math.ceil(timing04.duration * FPS)} />
    <Still id="HandballThumb" component={ThumbnailHandball} width={1080} height={1920} />
    <Composition id="ParentVoice" component={ParentVoice} width={1080} height={1920} fps={FPS}
      durationInFrames={Math.ceil(timing05.duration * FPS)} />
    <Still id="ParentVoiceThumb" component={ThumbnailParentVoice} width={1080} height={1920} />
    <Composition id="Mirror" component={Mirror} width={1080} height={1920} fps={FPS}
      durationInFrames={Math.ceil(timing06.duration * FPS)} />
    <Still id="MirrorThumb" component={ThumbnailMirror} width={1080} height={1920} />
    <Composition id="Backpass" component={Backpass} width={1080} height={1920} fps={FPS}
      durationInFrames={Math.ceil(timing07.duration * FPS)} />
    <Still id="BackpassThumb" component={ThumbnailBackpass} width={1080} height={1920} />
    <Composition id="SideGate" component={SideGate} width={1080} height={1920} fps={FPS}
      durationInFrames={Math.ceil(timing08.duration * FPS)} />
    <Still id="SideGateThumb" component={ThumbnailSideGate} width={1080} height={1920} />
    <Composition id="Line" component={Line} width={1080} height={1920} fps={FPS}
      durationInFrames={Math.ceil(timing09.duration * FPS)} />
    <Still id="LineThumb" component={ThumbnailLine} width={1080} height={1920} />
    <Composition id="LineGoal" component={LineGoal} width={1080} height={1920} fps={FPS}
      durationInFrames={Math.ceil(timing10.duration * FPS)} />
    <Still id="LineGoalThumb" component={ThumbnailLineGoal} width={1080} height={1920} />
    <Composition id="EightOffside" component={EightOffside} width={1080} height={1920} fps={FPS}
      durationInFrames={Math.ceil(timing11.duration * FPS)} />
    <Still id="EightOffsideThumb" component={ThumbnailEightOffside} width={1080} height={1920} />
    <Composition id="GoalKick" component={GoalKick} width={1080} height={1920} fps={FPS}
      durationInFrames={Math.ceil(timing12.duration * FPS)} />
    <Still id="GoalKickThumb" component={ThumbnailGoalKick} width={1080} height={1920} />
    <Composition id="ThreeV3" component={ThreeV3} width={1080} height={1920} fps={FPS}
      durationInFrames={Math.ceil(timing13.duration * FPS)} />
    <Still id="ThreeV3Thumb" component={ThumbnailThreeV3} width={1080} height={1920} />
    <Composition id="CornerKick" component={CornerKick} width={1080} height={1920} fps={FPS}
      durationInFrames={Math.ceil(timing14.duration * FPS)} />
    <Still id="CornerKickThumb" component={ThumbnailCornerKick} width={1080} height={1920} />
    <Composition id="PenaltyGk" component={PenaltyGk} width={1080} height={1920} fps={FPS}
      durationInFrames={Math.ceil(timing15.duration * FPS)} />
    <Still id="PenaltyGkThumb" component={ThumbnailPenaltyGk} width={1080} height={1920} />
    <Composition id="FreeZone" component={FreeZone} width={1080} height={1920} fps={FPS}
      durationInFrames={Math.ceil(timing16.duration * FPS)} />
    <Still id="FreeZoneThumb" component={ThumbnailFreeZone} width={1080} height={1920} />
    <Composition id="FilmV2" component={Film} width={1080} height={1920} fps={FPS} durationInFrames={Math.round(V2_DUR * FPS)} />
    <Still id="ThumbV2" component={ThumbV2} width={1080} height={1920} />
    <Composition id="FilmV17" component={FilmV17} width={1080} height={1920} fps={FPS} durationInFrames={Math.round(V17_DUR * FPS)} />
    <Still id="ThumbV17" component={ThumbV17} width={1080} height={1920} />
  </>
);
