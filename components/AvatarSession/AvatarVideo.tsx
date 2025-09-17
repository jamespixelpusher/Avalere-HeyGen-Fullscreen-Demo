import React, { forwardRef } from "react";
import { useStreamingAvatarSession } from "../logic/useStreamingAvatarSession";
import { StreamingAvatarSessionState } from "../logic";

export const AvatarVideo = forwardRef<HTMLVideoElement>(({}, ref) => {
  const { sessionState } = useStreamingAvatarSession();
  const isLoaded = sessionState === StreamingAvatarSessionState.CONNECTED;

  return (
    <>
      <video
        ref={ref}
        autoPlay
        playsInline
        style={{
          width: "100%",
          height: "100%",
          objectFit: "contain",
        }}
      >
        <track kind="captions" />
      </video>
      {!isLoaded && (
        <div className="w-full h-full flex items-center justify-center absolute top-0 left-0 bg-black">
          <div className="text-white text-xl">Loading...</div>
        </div>
      )}
    </>
  );
});
AvatarVideo.displayName = "AvatarVideo";
