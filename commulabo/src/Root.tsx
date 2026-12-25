import {Composition, Still} from 'remotion';
import {Boundary, BOUNDARY_FRAMES, BoundaryThumb} from './Boundary';
import {SmallTalk, SMALLTALK_FRAMES, SmallTalkThumb} from './SmallTalk';
import {Decline, DECLINE_FRAMES, DeclineThumb} from './Decline';
import {Reply, REPLY_FRAMES, ReplyThumb} from './Reply';
import {Explain, EXPLAIN_FRAMES, ExplainThumb} from './Explain';
import {BeforeDecline, BEFORE_DECLINE_FRAMES, BeforeDeclineThumb} from './BeforeDecline';
import {OneQuestion, ONE_QUESTION_FRAMES, OneQuestionThumb} from './OneQuestion';
import {Apology, APOLOGY_FRAMES, ApologyThumb} from './Apology';
import {Request, REQUEST_FRAMES, RequestThumb} from './Request';
import {Anger, ANGER_FRAMES, AngerThumb} from './Anger';
import {BossCheck, BOSS_CHECK_FRAMES, BossCheckThumb} from './BossCheck';
import {FPS, H, W} from './theme';

export const RemotionRoot = () => (
  <>
    {/* 1本目: 「空いてる？」に即答しない返し */}
    <Composition id="Decline" component={Decline} durationInFrames={DECLINE_FRAMES} fps={FPS} width={W} height={H} />
    <Still id="DeclineThumb" component={DeclineThumb} width={W} height={H} />
    {/* 2本目: 同じ仕事を振られた時の返し */}
    <Composition id="Boundary" component={Boundary} durationInFrames={BOUNDARY_FRAMES} fps={FPS} width={W} height={H} />
    <Still id="BoundaryThumb" component={BoundaryThumb} width={W} height={H} />
    {/* 3本目: 雑談が止まる質問 */}
    <Composition id="SmallTalk" component={SmallTalk} durationInFrames={SMALLTALK_FRAMES} fps={FPS} width={W} height={H} />
    <Still id="SmallTalkThumb" component={SmallTalkThumb} width={W} height={H} />
    {/* 4本目: 返信を急かさない返し */}
    <Composition id="Reply" component={Reply} durationInFrames={REPLY_FRAMES} fps={FPS} width={W} height={H} />
    <Still id="ReplyThumb" component={ReplyThumb} width={W} height={H} />
    {/* 5本目: 説明が長い人の返し */}
    <Composition id="Explain" component={Explain} durationInFrames={EXPLAIN_FRAMES} fps={FPS} width={W} height={H} />
    <Still id="ExplainThumb" component={ExplainThumb} width={W} height={H} />
    {/* 6本目: 断る前に言う一言 */}
    <Composition id="BeforeDecline" component={BeforeDecline} durationInFrames={BEFORE_DECLINE_FRAMES} fps={FPS} width={W} height={H} />
    <Still id="BeforeDeclineThumb" component={BeforeDeclineThumb} width={W} height={H} />
    {/* 7本目: 質問攻めにならない聞き返し */}
    <Composition id="OneQuestion" component={OneQuestion} durationInFrames={ONE_QUESTION_FRAMES} fps={FPS} width={W} height={H} />
    <Still id="OneQuestionThumb" component={OneQuestionThumb} width={W} height={H} />
    {/* 8本目: 謝りすぎない謝り方 */}
    <Composition id="Apology" component={Apology} durationInFrames={APOLOGY_FRAMES} fps={FPS} width={W} height={H} />
    <Still id="ApologyThumb" component={ApologyThumb} width={W} height={H} />
    {/* 9本目: 頼みごとを断られにくくする一言 */}
    <Composition id="Request" component={Request} durationInFrames={REQUEST_FRAMES} fps={FPS} width={W} height={H} />
    <Still id="RequestThumb" component={RequestThumb} width={W} height={H} />
    {/* 10本目: 相手が怒っている時の最初の一言（交渉術シリーズ #1） */}
    <Composition id="Anger" component={Anger} durationInFrames={ANGER_FRAMES} fps={FPS} width={W} height={H} />
    <Still id="AngerThumb" component={AngerThumb} width={W} height={H} />
    {/* 11本目: 「上司に確認します」が交渉を止める理由（交渉術シリーズ #2） */}
    <Composition id="BossCheck" component={BossCheck} durationInFrames={BOSS_CHECK_FRAMES} fps={FPS} width={W} height={H} />
    <Still id="BossCheckThumb" component={BossCheckThumb} width={W} height={H} />
  </>
);
