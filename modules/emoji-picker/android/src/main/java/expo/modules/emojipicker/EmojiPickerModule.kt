package expo.modules.emojipicker

import android.content.Context
import android.view.ContextThemeWrapper
import android.view.MotionEvent
import android.view.ViewGroup
import androidx.emoji2.emojipicker.EmojiPickerView
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView

class EmojiPickerModule : Module() {
    override fun definition() = ModuleDefinition {
        Name("EmojiPicker")
        View(EmojiPickerExpoView::class) {
            Events("onEmojiSelected")
        }
    }
}

class EmojiPickerExpoView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
    override val shouldUseAndroidLayout = true
    private val onEmojiSelected by EventDispatcher()

    override fun dispatchTouchEvent(event: MotionEvent): Boolean {
        if (event.actionMasked == MotionEvent.ACTION_DOWN) {
            parent?.requestDisallowInterceptTouchEvent(true)
        }
        return super.dispatchTouchEvent(event)
    }

    init {
        val picker = EmojiPickerView(ContextThemeWrapper(context, android.R.style.Theme_Material)).apply {
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
            setOnEmojiPickedListener { item ->
                onEmojiSelected(mapOf("emoji" to item.emoji))
            }
        }
        addView(picker)
    }
}
