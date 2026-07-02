import React from "react";
import { BannerAd, BannerAdSize } from "react-native-google-mobile-ads";

type AdBannerProps = {
  unitId: string;
};

export default function AdBanner({ unitId }: AdBannerProps) {
  return <BannerAd unitId={unitId} size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER} />;
}
