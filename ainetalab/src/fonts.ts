import '@fontsource/noto-sans-jp/700.css';
import '@fontsource/noto-sans-jp/900.css';
import {useEffect, useState} from 'react';
import {continueRender, delayRender} from 'remotion';

export const useFonts = (text: string) => {
  const [handle] = useState(() => delayRender('fonts'));
  useEffect(() => {
    Promise.all([
      document.fonts.load(`700 40px "Noto Sans JP"`, text),
      document.fonts.load(`900 40px "Noto Sans JP"`, text),
    ])
      .then(() => document.fonts.ready)
      .then(() => continueRender(handle));
  }, [handle, text]);
};
