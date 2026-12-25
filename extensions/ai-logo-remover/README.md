# AI Logo Remover

Extension Cocos Creator 3.8 (Windows x64) để xoá logo AI **nhìn thấy được** trên ảnh PNG/JPG của bạn. Chạy hoàn toàn trên máy, không gửi ảnh đi đâu.

Mở: menu **Extension → AI Logo Remover**.

1. Chọn ảnh trong Assets rồi bấm **Lấy ảnh đang chọn trong Assets**, hoặc kéo file từ Explorer vào.
2. Ảnh Gemini: bấm **Xoá logo Gemini**. Logo khác: tô kín logo rồi bấm **Xoá vùng đã tô**.
3. **Lưu bản mới** (`ten_clean.png`) hoặc **Lưu đè** (bản cũ nằm trong `temp/ai-logo-remover/backup`).

Chọn nhiều ảnh thì có thêm nút xoá logo Gemini hàng loạt.

## Bản web

`ai-logo-remover.html` là bản chạy trong trình duyệt, không cần Cocos. Gửi riêng file này cho người khác cũng dùng được: mở bằng Chrome hoặc Edge, thả ảnh vào, xoá rồi tải về.

- Xoá logo Gemini chạy được ngay, không cần mạng.
- Cọ tô cần model LaMa ở lần đầu: bấm **Tải model** (208 MB), hoặc **Chọn file có sẵn trên máy** rồi trỏ tới `models/lama_fp32.onnx`. Trình duyệt giữ lại cho lần sau.
- Có card đồ hoạ hỗ trợ WebGPU thì mỗi lần vẽ bù mất vài giây, không có thì chạy bằng CPU, khoảng 15 đến 30 giây.

## Máy mới clone project

Model LaMa nặng 208 MB nên không nằm trong git. Cần Node 18+, chạy một lần:

    node extensions/ai-logo-remover/scripts/download-model.js

Phần Gemini không cần model này.

## Giới hạn

- Không gỡ dấu ẩn (SynthID) và giữ nguyên metadata nguồn gốc (C2PA, EXIF, XMP) của ảnh gốc.
- Chỉ dùng với ảnh bạn có quyền chỉnh sửa.
- **Xoá logo Gemini** chỉ nhận logo ở đúng vị trí chuẩn, trên vùng ảnh đục. Ảnh đã cắt hoặc thu phóng nhiều có thể không nhận ra, khi đó hãy dùng cọ.
- Cọ chỉ vẽ lại màu, không đổi độ trong suốt.

## Nguồn

| Thành phần | Phiên bản | License |
|---|---|---|
| [GargantuaX/gemini-watermark-remover](https://github.com/GargantuaX/gemini-watermark-remover) (`src/sdk/image-data.js`, đóng gói bằng esbuild) | commit 3343ce9 | MIT |
| [LaMa](https://github.com/advimman/lama), bản ONNX [Carve/LaMa-ONNX](https://huggingface.co/Carve/LaMa-ONNX) | lama_fp32.onnx | Apache-2.0 |
| onnxruntime-node | 1.16.3 | MIT |
| pngjs | 7.0.0 | MIT |
| jpeg-js | 0.4.4 | BSD-3-Clause |

Tham khảo thêm: [dinoBOLT/Gemini-Watermark-Remover](https://github.com/dinoBOLT/Gemini-Watermark-Remover) (cách dùng LaMa ONNX, không chép code).
