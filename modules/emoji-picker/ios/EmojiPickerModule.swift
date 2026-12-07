import EmojiKit
import ExpoModulesCore
import SwiftUI

public class EmojiPickerModule: Module {
  public func definition() -> ModuleDefinition {
    Name("EmojiPicker")
    View(EmojiPickerView.self)
  }
}

private final class EmojiPickerProps: ExpoSwiftUI.ViewProps {
  let onEmojiSelected = EventDispatcher()
}

private struct EmojiPickerView: ExpoSwiftUI.View, ExpoSwiftUI.WithHostingView {
  @ObservedObject var props: EmojiPickerProps
  @State private var query = ""
  @State private var category: EmojiCategory?
  @State private var selection: Emoji.GridSelection?

  init(props: EmojiPickerProps) {
    self.props = props
  }

  var body: some View {
    VStack(spacing: 8) {
      TextField("Search emoji", text: $query)
        .textFieldStyle(.roundedBorder)
        .padding(.horizontal)
      EmojiGridScrollView(
        category: $category,
        selection: $selection,
        query: query,
        action: { props.onEmojiSelected(["emoji": $0.char]) },
        sectionTitle: { $0.view },
        gridItem: { $0.view }
      )
    }
  }
}
