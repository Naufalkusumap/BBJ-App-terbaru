import React, { useRef, useState } from "react";
import { View } from "react-native";
import { WebView } from "react-native-webview";

const MapSetMobile = ({ onMapClick }) => {
  const webViewRef = useRef(null);
  const [selectedLocation, setSelectedLocation] = useState(null);

  // Fungsi untuk menangkap pesan dari WebView (koordinat dari peta)
  const handleMessage = (event) => {
    const location = JSON.parse(event.nativeEvent.data);
    console.log(location);  // Menampilkan lokasi yang dipilih
    setSelectedLocation(location);  // Update state dengan koordinat yang dipilih
    if (onMapClick) {
      onMapClick(location.lat, location.lng); // Kirim ke form
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <WebView
        ref={webViewRef}
        // Pastikan URL GitHub Pages yang benar digunakan
        source={{ uri: "https://leafletmap-bbj.vercel.app/" }} // Ganti dengan URL GitHub Pages Anda
        onMessage={handleMessage} // Menangani pesan dari WebView
        javaScriptEnabled={true}
        domStorageEnabled={true}
        style={{ flex: 1 }}
        nestedScrollEnabled = {true}
      />
    </View>
  );
};

export default MapSetMobile;
