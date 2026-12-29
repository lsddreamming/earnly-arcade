// Opt-in, half-duplex calls. The browser may use network speech services.
// The camera is sampled locally for light and color only.
(function (host) {
  'use strict';

  function create({video, onText, onState, onCamera = () => {}, onVoices = () => {}}) {
    const Recognition = host.SpeechRecognition || host.webkitSpeechRecognition;
    const synth = host.speechSynthesis;
    let lang = 'en', voice = '', current = null, disposed = false;
    const label = (en, es) => lang === 'es' ? es : en;
    const active = session => session === current && !disposed;

    function configure(options = {}) {
      if ('lang' in options) lang = options.lang === 'es' ? 'es' : 'en';
      if ('voice' in options) voice = options.voice || '';
    }

    function voices() {
      try { return synth?.getVoices() || []; } catch { return []; }
    }

    function listVoices() {
      if (!disposed) onVoices(voices().map(({name, voiceURI, lang}) => ({name, voiceURI, lang})));
    }

    function state(session, status) {
      if (active(session)) onState({mode: session.mode, status, speaking: !!session.utterance});
    }

    function abortInput(session) {
      const task = session.task;
      session.task = null;
      try { task?.abort(); } catch { /* Some engines already ended after a result. */ }
    }

    function cancelSpeech(session) {
      if (!session.utterance) return;
      session.utterance = null;
      try { synth.cancel(); } catch { /* Already interrupted. */ }
    }

    function release(stream) {
      stream?.getTracks().forEach(track => {
        track.onended = null;
        track.stop();
      });
    }

    function finish(status = '') {
      const session = current;
      if (!session) return;
      // Invalidate first. Native abort/cancel can dispatch events synchronously.
      current = null;
      clearTimeout(session.timer);
      clearInterval(session.sampling);
      abortInput(session);
      cancelSpeech(session);
      release(session.stream);
      if (session.mode === 'video') {
        if (video && session.stream && video.srcObject === session.stream) {
          video.pause();
          video.srcObject = null;
        }
        session.summary = '';
        onCamera('');
      }
      onState({mode: 'off', status, speaking: false});
    }

    function stop() {
      finish(label('Stopped', 'Detenido'));
    }

    function schedule(session, delay, action) {
      clearTimeout(session.timer);
      session.timer = setTimeout(() => {
        if (active(session)) action();
      }, delay);
    }

    function timeout(session, delay) {
      schedule(session, delay, () => finish(label('Timed out. Tap to try again.', 'Se agotó el tiempo. Inténtalo de nuevo.')));
    }

    // No frames or per-pixel data are retained. Never infer identity, mood or health.
    function sample(session) {
      if (!active(session) || video.readyState < 2) return;
      const canvas = host.document.createElement('canvas');
      canvas.width = 16;
      canvas.height = 12;
      try {
        const ctx = canvas.getContext('2d', {willReadFrequently: true});
        ctx.drawImage(video, 0, 0, 16, 12);
        const pixels = ctx.getImageData(0, 0, 16, 12).data;
        let r = 0, g = 0, b = 0;
        for (let i = 0; i < pixels.length; i += 4) {
          r += pixels[i]; g += pixels[i + 1]; b += pixels[i + 2];
        }
        const count = pixels.length / 4;
        const light = (r * .21 + g * .72 + b * .07) / count;
        const brightness = light < 70 ? label('Dim light', 'Luz tenue')
          : light < 160 ? label('Soft light', 'Luz suave') : label('Bright light', 'Luz intensa');
        const warmth = (r - b) / count;
        const tone = warmth > 22 ? label('warm tones', 'tonos cálidos')
          : warmth < -22 ? label('cool tones', 'tonos fríos') : label('neutral tones', 'tonos neutros');
        const summary = brightness + ' · ' + tone;
        if (session.summary !== summary) {
          session.summary = summary;
          onCamera(summary);
        }
      } catch {
        // Camera preview and audio still work if canvas reads aren't available.
        if (session.summary) onCamera('');
        session.summary = '';
      } finally {
        canvas.width = 0;
      }
    }

    async function openCamera(session) {
      try {
        const stream = await host.navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {facingMode: {ideal: 'user'}, width: {ideal: 480}, frameRate: {ideal: 15}}
        });
        if (!active(session)) return release(stream);
        session.stream = stream;
        if (host.document.hidden) return stop();
        const track = stream.getVideoTracks()[0];
        if (!track || track.readyState === 'ended') throw Error('No video');
        track.onended = () => {
          if (active(session)) finish(label('Camera stopped', 'Cámara apagada'));
        };
        video.muted = true;
        video.playsInline = true;
        video.srcObject = stream;
        await video.play();
        if (!active(session)) return;
        session.cameraReady = true;
        session.sampling = setInterval(() => sample(session), 2000);
        sample(session);
        if (session.task) state(session, label('Listening…', 'Escuchando…'));
      } catch {
        if (active(session)) finish(label('Allow camera access in Safari or try a voice call.', 'Permite la cámara en Safari o prueba una llamada de voz.'));
      }
    }

    function cameraAnswer(session, text) {
      if (session.mode !== 'video') return;
      if (!/^[¿\s]*(?:(?:hey |hola )?mira[, ]+)?(?:what (?:can|do) you see(?: right now)?|can you see me|how(?:'s| is) the lighting|qu[eé] (?:ves|puedes ver)|(?:me ves|puedes verme)|c[oó]mo est[áa] la luz)[?!.\s]*$/i.test(text)) return;
      return session.summary
        ? label('I can only estimate the light and colors. ', 'Solo puedo estimar la luz y los colores. ') + session.summary + '.'
        : label('I can’t read the lighting right now.', 'Ahora mismo no puedo detectar la luz.');
    }

    function resume(session) {
      if (session.mode === 'off') return finish();
      // Leave a short gap after the speaker stops so its tail isn't transcribed.
      state(session, label('Your turn', 'Tu turno'));
      if (active(session)) schedule(session, 350, () => listen(session));
    }

    function playbackError() {
      finish(label('Audio unavailable. Try a different voice or read the chat.', 'Audio no disponible. Prueba otra voz o lee el chat.'));
    }

    function read(session, text) {
      if (!active(session)) return;
      if (host.document.hidden) return stop();
      if (!text) return resume(session);
      try {
        const utterance = new host.SpeechSynthesisUtterance(text);
        const selected = voices().find(v => v.voiceURI === voice && v.lang.toLowerCase().startsWith(lang));
        if (selected) utterance.voice = selected;
        utterance.lang = selected?.lang || label('en-US', 'es-ES');
        session.utterance = utterance;
        utterance.onend = () => {
          if (!active(session) || utterance !== session.utterance) return;
          session.utterance = null;
          resume(session);
        };
        utterance.onerror = () => {
          if (active(session) && utterance === session.utterance) playbackError();
        };
        timeout(session, Math.min(120000, 12000 + text.length * 110));
        state(session, label('Speaking…', 'Hablando…'));
        if (active(session) && session.utterance === utterance) synth.speak(utterance);
      } catch {
        if (active(session)) playbackError();
      }
    }

    function speak(text) {
      if (disposed) return;
      if (!text?.trim()) {
        const session = current;
        if (!session?.utterance) return;
        cancelSpeech(session);
        return resume(session);
      }
      finish();
      current = {mode: 'off'};
      read(current, text.trim());
    }

    async function answer(session, text) {
      try {
        if (session.camera) await session.camera;
        if (!active(session)) return;
        if (host.document.hidden) return stop();
        if (session.mode === 'dictate') {
          await onText(text);
          if (active(session)) finish(label('Microphone off', 'Micrófono apagado'));
          return;
        }
        if (/^(?:(?:hey |hola )?mira[, ]+)?(?:stop|hang up|end (?:the )?call|turn off (?:the )?(?:camera|mic(?:rophone)?)|cuelga|terminar (?:la )?llamada|apaga la c[áa]mara)[.!?\s]*$/i.test(text)) return stop();
        state(session, label('Thinking…', 'Pensando…'));
        if (!active(session)) return;
        const reply = await onText(text, cameraAnswer(session, text));
        if (active(session)) read(session, reply);
      } catch {
        if (active(session)) finish(label('Couldn’t finish that turn. Try typing.', 'No se pudo responder. Prueba el chat.'));
      }
    }

    function silent(session) {
      abortInput(session);
      if (session.mode === 'dictate' || session.retried) {
        return finish(label('No speech heard. Tap to retry.', 'No oí tu voz. Toca para reintentar.'));
      }
      session.retried = true;
      resume(session);
    }

    function listen(session) {
      if (!active(session)) return;
      if (host.document.hidden) return stop();
      try {
        const task = new Recognition();
        session.task = task;
        const valid = () => active(session) && session.task === task;
        task.continuous = false;
        task.interimResults = false;
        task.lang = label('en-US', 'es-ES');
        task.onstart = () => {
          if (valid() && (session.mode !== 'video' || session.cameraReady)) state(session, label('Listening…', 'Escuchando…'));
        };
        task.onresult = event => {
          if (!valid()) return;
          const result = event.results?.[event.resultIndex || 0];
          if (result?.isFinal === false) return;
          const text = result?.[0]?.transcript?.trim();
          if (!text) return silent(session);
          abortInput(session);
          session.retried = false;
          timeout(session, 45000);
          answer(session, text);
        };
        task.onend = () => { if (valid()) silent(session); };
        task.onerror = event => {
          if (!valid()) return;
          if (event.error === 'no-speech') return silent(session);
          finish(event.error === 'network'
            ? label('Speech service offline. Try typing.', 'Servicio de voz sin conexión. Prueba el chat.')
            : label('Check microphone and speech access, or type instead.', 'Revisa el permiso del micrófono y de voz, o escribe.'));
        };
        timeout(session, 45000);
        task.start();
      } catch {
        if (active(session)) finish(label('Microphone unavailable. Try typing.', 'Micrófono no disponible. Prueba el chat.'));
      }
    }

    // Only call start from the explicit consent action. Request both permissions
    // within that gesture. Wait for a live camera before delivering any video turn.
    function start(mode) {
      if (disposed) return;
      finish();
      if (!['dictate', 'voice', 'video'].includes(mode) || host.document.hidden) return;
      const session = current = {mode};
      if (!Recognition) return finish(label('Voice input unavailable. Open in Safari or type.', 'Voz no disponible. Abre en Safari o escribe.'));
      if (mode !== 'dictate' && (!synth || !host.SpeechSynthesisUtterance)) return playbackError();
      if (mode === 'video' && (!video || !host.navigator?.mediaDevices?.getUserMedia)) {
        return finish(label('Camera unavailable. Try a voice call.', 'Cámara no disponible. Prueba una llamada de voz.'));
      }
      state(session, mode === 'video'
        ? label('Starting camera and microphone…', 'Iniciando cámara y micrófono…')
        : label('Starting microphone…', 'Iniciando micrófono…'));
      if (!active(session)) return;
      if (mode === 'video') session.camera = openCamera(session);
      listen(session);
    }

    function visibility() { if (host.document.hidden) stop(); }
    function destroy() {
      disposed = true;
      stop();
      host.removeEventListener('pagehide', stop);
      host.document.removeEventListener('visibilitychange', visibility);
      synth?.removeEventListener?.('voiceschanged', listVoices);
    }

    host.addEventListener('pagehide', stop);
    host.document.addEventListener('visibilitychange', visibility);
    synth?.addEventListener?.('voiceschanged', listVoices);
    Promise.resolve().then(listVoices);
    return {start, stop, speak, configure, destroy};
  }

  host.RealmsCalls = {create};
})(window);
