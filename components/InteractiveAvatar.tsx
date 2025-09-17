import {
  AvatarQuality,
  StreamingEvents,
  VoiceChatTransport,
  VoiceEmotion,
  StartAvatarRequest,
  STTProvider,
  ElevenLabsModel,
} from "@heygen/streaming-avatar";
import { useEffect, useRef, useState } from "react";
import { useMemoizedFn, useUnmount } from "ahooks";

import { AvatarVideo } from "./AvatarSession/AvatarVideo";
import { useStreamingAvatarSession } from "./logic/useStreamingAvatarSession";
import { useVoiceChat } from "./logic/useVoiceChat";
import { StreamingAvatarProvider, StreamingAvatarSessionState } from "./logic";
import { LoadingIcon } from "./Icons";

const DEFAULT_CONFIG: StartAvatarRequest = {
  quality: AvatarQuality.High,
  avatarName: "Judy_Lawyer_Sitting2_public",
  knowledgeId: "bfca337642ba4468a592b3b1eda1487c",
  voice: {
    rate: 1.5,
    emotion: VoiceEmotion.EXCITED,
    model: ElevenLabsModel.eleven_flash_v2_5,
  },
  language: "en",
  voiceChatTransport: VoiceChatTransport.LIVEKIT,
  sttSettings: {
    provider: STTProvider.DEEPGRAM,
  },
};

function InteractiveAvatar() {
  const { initAvatar, startAvatar, stopAvatar, sessionState, stream } =
    useStreamingAvatarSession();
  const { startVoiceChat } = useVoiceChat();

  const [config] = useState<StartAvatarRequest>(DEFAULT_CONFIG);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isStarting, setIsStarting] = useState(false);

  const mediaStream = useRef<HTMLVideoElement>(null);

  async function fetchAccessToken() {
    try {
      const response = await fetch("/api/get-access-token", {
        method: "POST",
      });
      const token = await response.text();

      console.log("Access Token:", token); // Log the token to verify

      return token;
    } catch (error) {
      console.error("Error fetching access token:", error);
      throw error;
    }
  }

  const startSessionV2 = useMemoizedFn(async () => {
    try {
      setIsStarting(true);
      console.log("Starting avatar session...");
      
      // Suppress LiveKit DataChannel errors that don't affect functionality
      const originalConsoleError = console.error;
      console.error = (...args) => {
        const message = args[0]?.toString() || '';
        if (message.includes('DataChannel error') || message.includes('lossy')) {
          // Suppress these harmless LiveKit errors
          return;
        }
        originalConsoleError.apply(console, args);
      };
      
      const newToken = await fetchAccessToken();
      console.log("Got access token, initializing avatar...");
      const avatar = initAvatar(newToken);

      avatar.on(StreamingEvents.AVATAR_START_TALKING, (e) => {
        console.log("Avatar started talking", e);
      });
      avatar.on(StreamingEvents.AVATAR_STOP_TALKING, (e) => {
        console.log("Avatar stopped talking", e);
      });
      avatar.on(StreamingEvents.STREAM_DISCONNECTED, () => {
        console.log("Stream disconnected");
      });
      avatar.on(StreamingEvents.STREAM_READY, (event) => {
        console.log(">>>>> Stream ready:", event.detail);
      });
      avatar.on(StreamingEvents.USER_START, (event) => {
        console.log(">>>>> User started talking:", event);
      });
      avatar.on(StreamingEvents.USER_STOP, (event) => {
        console.log(">>>>> User stopped talking:", event);
      });
      avatar.on(StreamingEvents.USER_END_MESSAGE, (event) => {
        console.log(">>>>> User end message:", event);
      });
      avatar.on(StreamingEvents.USER_TALKING_MESSAGE, (event) => {
        console.log(">>>>> User talking message:", event);
      });
      avatar.on(StreamingEvents.AVATAR_TALKING_MESSAGE, (event) => {
        console.log(">>>>> Avatar talking message:", event);
      });
      avatar.on(StreamingEvents.AVATAR_END_MESSAGE, (event) => {
        console.log(">>>>> Avatar end message:", event);
      });

      console.log("Starting avatar with config:", config);
      await startAvatar(config);
      console.log("Avatar started, starting voice chat...");
      await startVoiceChat(); // Always start with voice chat
      console.log("Voice chat started, transitioning to fullscreen...");

      // Transition to fullscreen after starting
      setIsFullscreen(true);
      setIsStarting(false);
      
      // Restore original console.error after a delay
      setTimeout(() => {
        console.error = originalConsoleError;
      }, 5000);
    } catch (error) {
      console.error("Error starting avatar session:", error);
      setIsStarting(false);
      // Restore original console.error on error
      console.error = originalConsoleError;
    }
  });

  const handleClose = useMemoizedFn(() => {
    stopAvatar();
    setIsFullscreen(false);
  });

  useUnmount(() => {
    stopAvatar();
  });

  useEffect(() => {
    if (stream && mediaStream.current) {
      mediaStream.current.srcObject = stream;
      mediaStream.current.onloadedmetadata = () => {
        mediaStream.current!.play().catch(console.error);
      };
      mediaStream.current.onerror = (e) => {
        console.error("Video error:", e);
      };
    }
  }, [stream, mediaStream.current]);

  // Additional effect to handle case where stream is available but video ref isn't ready yet
  useEffect(() => {
    if (stream && !mediaStream.current) {
      const timer = setTimeout(() => {
        if (stream && mediaStream.current) {
          mediaStream.current.srcObject = stream;
          mediaStream.current.onloadedmetadata = () => {
            mediaStream.current!.play().catch(console.error);
          };
        }
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [stream, isFullscreen]);

  // Start state - only show start button or loading
  if (!isFullscreen) {
    return (
      <div className="w-full h-screen flex items-center justify-center bg-black">
        {isStarting ? (
          <div className="flex flex-col items-center gap-4">
            <LoadingIcon />
            <div className="text-white text-xl">Starting Avatar...</div>
          </div>
        ) : (
          <button
            onClick={startSessionV2}
            className="cursor-pointer hover:opacity-80 transition-opacity"
          >
            <img 
              src="/start_button.svg" 
              alt="Start Avatar" 
              className="w-auto h-auto max-w-xs"
            />
          </button>
        )}
      </div>
    );
  }

  // Chat state - fullscreen avatar with only close button
  return (
    <div className="w-full h-screen bg-black relative overflow-hidden">
      {/* Close Button - Bottom Right */}
      <button
        onClick={handleClose}
        className="absolute bottom-4 right-4 z-10 cursor-pointer hover:opacity-80 transition-opacity"
      >
        <img 
          src="/close_button.png" 
          alt="Close Avatar" 
          style={{ width: '250px', height: '104px' }}
          className="object-contain"
        />
      </button>

      {/* Avatar Video - Fullscreen */}
      <div className="w-full h-full flex items-center justify-center">
        {sessionState === StreamingAvatarSessionState.CONNECTED ? (
          <AvatarVideo ref={mediaStream} />
        ) : sessionState === StreamingAvatarSessionState.INACTIVE ? (
          <div className="text-white text-xl">Avatar Disconnected</div>
        ) : (
          <div className="text-white text-xl flex items-center gap-2">
            <LoadingIcon />
            <span>Connecting...</span>
          </div>
        )}
      </div>
    </div>
  );
}

export default function InteractiveAvatarWrapper() {
  return (
    <StreamingAvatarProvider basePath={process.env.NEXT_PUBLIC_BASE_API_URL}>
      <InteractiveAvatar />
    </StreamingAvatarProvider>
  );
}
