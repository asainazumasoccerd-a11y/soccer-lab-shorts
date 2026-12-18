import {Composition, Still} from 'remotion';
import {Main, TOTAL_FRAMES} from './Main';
import {Thumbnail} from './Thumbnail';
import {Furusato, FURUSATO_FRAMES, FurusatoThumb} from './Furusato';
import {GeminiHub, GEMINI_FRAMES, GeminiHubThumb} from './GeminiHub';
import {Reservation, RESERVATION_FRAMES, ReservationThumb} from './Reservation';
import {Receipt, RECEIPT_FRAMES, ReceiptThumb} from './Receipt';
import {ReceiptRemake, REMAKE_FRAMES, ReceiptRemakeThumb} from './ReceiptRemake';
import {FPS, H, W} from './theme';

export const RemotionRoot = () => (
  <>
    {/* 1本目: サブスク */}
    <Composition id="Main" component={Main} durationInFrames={TOTAL_FRAMES} fps={FPS} width={W} height={H} />
    <Still id="Thumbnail" component={Thumbnail} width={W} height={H} />
    {/* 2本目: ふるさと納税 */}
    <Composition id="Furusato" component={Furusato} durationInFrames={FURUSATO_FRAMES} fps={FPS} width={W} height={H} />
    <Still id="FurusatoThumb" component={FurusatoThumb} width={W} height={H} />
    {/* 3本目: Geminiハブ */}
    <Composition id="GeminiHub" component={GeminiHub} durationInFrames={GEMINI_FRAMES} fps={FPS} width={W} height={H} />
    <Still id="GeminiHubThumb" component={GeminiHubThumb} width={W} height={H} />
    {/* 4本目: 予約 */}
    <Composition id="Reservation" component={Reservation} durationInFrames={RESERVATION_FRAMES} fps={FPS} width={W} height={H} />
    <Still id="ReservationThumb" component={ReservationThumb} width={W} height={H} />
    {/* 5本目: レシート家計簿 */}
    <Composition id="Receipt" component={Receipt} durationInFrames={RECEIPT_FRAMES} fps={FPS} width={W} height={H} />
    <Still id="ReceiptThumb" component={ReceiptThumb} width={W} height={H} />
    {/* 5本目 作り直し（完成品版） */}
    <Composition id="ReceiptRemake" component={ReceiptRemake} durationInFrames={REMAKE_FRAMES} fps={FPS} width={W} height={H} />
    <Still id="ReceiptRemakeThumb" component={ReceiptRemakeThumb} width={W} height={H} />
  </>
);
