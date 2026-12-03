import Foundation
import PDFKit
import Vision

do {
    let arguments = CommandLine.arguments
    guard arguments.count > 2,
        let document = PDFDocument(url: URL(fileURLWithPath: arguments[1]))
    else {
        throw CocoaError(.fileReadCorruptFile)
    }

    struct ScannedPage: Encodable {
        let number: Int
        let text: String
    }

    let results = try arguments.dropFirst(2).map { argument in
        guard let number = Int(argument), number > 0,
            let page = document.page(at: number - 1)
        else {
            throw CocoaError(.fileReadCorruptFile)
        }
        let thumbnail = page.thumbnail(of: CGSize(width: 2000, height: 2000), for: .mediaBox)
        var bounds = CGRect(origin: .zero, size: thumbnail.size)
        guard let image = thumbnail.cgImage(forProposedRect: &bounds, context: nil, hints: nil) else {
            throw CocoaError(.fileReadCorruptFile)
        }
        let request = VNRecognizeTextRequest()
        request.recognitionLevel = .accurate
        request.recognitionLanguages = ["ko-KR", "en-US"]
        try VNImageRequestHandler(cgImage: image).perform([request])
        let lines = Dictionary(grouping: request.results ?? []) { observation in
            Int(observation.boundingBox.midY * 110)
        }
        let text = lines.keys.sorted(by: >).compactMap { line in
            lines[line]?.sorted { $0.boundingBox.minX < $1.boundingBox.minX }
                .compactMap { $0.topCandidates(1).first?.string }
                .joined(separator: " ")
        }.joined(separator: "\n")
        return ScannedPage(number: number, text: text)
    }

    FileHandle.standardOutput.write(try JSONEncoder().encode(results))
} catch {
    FileHandle.standardError.write(Data("로컬 OCR 실패: \(error.localizedDescription)\n".utf8))
    exit(EXIT_FAILURE)
}
