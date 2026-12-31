package app.maapp

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Bundle
import android.os.CountDownTimer
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.widget.Button
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import android.window.OnBackInvokedDispatcher

/** The screen a blocked app is replaced with: indigo cloth, white motifs, one way back to work. */
class BlockActivity : Activity() {

    private var timer: CountDownTimer? = null
    private lateinit var pkg: String
    private lateinit var appName: String
    private lateinit var openAnyway: Button

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (android.os.Build.VERSION.SDK_INT >= 33) {
            onBackInvokedDispatcher.registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT) { goHome() }
        }
        render(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        render(intent)
    }

    @Deprecated("Back goes home, never into the blocked app.")
    override fun onBackPressed() = goHome()

    override fun onDestroy() {
        timer?.cancel()
        super.onDestroy()
    }

    private fun render(i: Intent) {
        timer?.cancel()
        pkg = i.getStringExtra(EXTRA_PKG) ?: ""
        appName = labelOf(this, pkg)
        val title = i.getStringExtra(EXTRA_TITLE) ?: "Focus"
        val until = i.getLongExtra(EXTRA_UNTIL, 0)

        val column = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(28), dp(48), dp(28), dp(40))
        }
        val reason = runCatching { Reason.valueOf(i.getStringExtra(EXTRA_REASON) ?: "FOCUS") }.getOrDefault(Reason.FOCUS)
        val limit = Rules.minutesLabel(i.getIntExtra(EXTRA_LIMIT, 0))
        val (label, heading, body) = when (reason) {
            Reason.FOCUS -> Triple(
                "Focus time",
                if (until > 0) "$title until ${Focus.clock(until)}" else title,
                "$appName is blocked until then. Your future self is counting on this block.",
            )
            Reason.LIMIT -> Triple(
                "Daily limit",
                title,
                "You've used your $limit of $appName today. It opens again tomorrow.",
            )
            Reason.MESSAGING -> Triple(
                appName,
                title,
                "You've used your $limit of $appName today. Calls still come through, and you can reply from the notification.",
            )
        }
        column.addView(text(label, 15f, alpha = 0.75f))
        column.addView(text(heading, 34f, bold = true).apply { setPadding(0, dp(6), 0, 0) })
        column.addView(text(body, 17f, alpha = 0.85f).apply { setPadding(0, dp(16), 0, dp(36)) })

        column.addView(button("Back to ma_app", filled = true) {
            startActivity(Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            finish()
        })
        openAnyway = if (reason == Reason.MESSAGING) {
            val left = Focus.quickLeft(this, pkg)
            button(if (left > 0) "Open for 5 minutes ($left left today)" else "No quick opens left today", filled = false) {
                if (Focus.useQuick(this, pkg)) openApp()
            }.apply { isEnabled = left > 0; alpha = if (left > 0) 1f else 0.55f }
        } else {
            button("Open $appName anyway", filled = false) { startWait() }
        }
        column.addView(openAnyway, LinearLayout.LayoutParams(MATCH_PARENT, dp(54)).apply { topMargin = dp(12) })

        val root = FrameLayout(this)
        root.addView(Cloth(this), FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT))
        root.addView(column, FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT))
        setContentView(root)
    }

    /** 30 seconds of waiting, then a 5-minute pass for this one app. */
    private fun startWait() {
        openAnyway.isEnabled = false
        timer = object : CountDownTimer(30_000, 1_000) {
            override fun onTick(left: Long) {
                openAnyway.text = "Wait ${(left + 999) / 1000} s, or go back to work"
            }
            override fun onFinish() {
                openAnyway.isEnabled = true
                openAnyway.text = "Open $appName for 5 minutes"
                openAnyway.setOnClickListener {
                    Focus.grantPass(this@BlockActivity, pkg)
                    openApp()
                }
            }
        }.start()
    }

    private fun openApp() {
        packageManager.getLaunchIntentForPackage(pkg)?.let { startActivity(it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
        finish()
    }

    private fun goHome() {
        startActivity(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        finish()
    }

    private fun dp(v: Int) = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v.toFloat(), resources.displayMetrics).toInt()

    private fun text(s: String, size: Float, bold: Boolean = false, alpha: Float = 1f) = TextView(this).apply {
        text = s
        setTextColor(Color.WHITE)
        this.alpha = alpha
        textSize = size
        if (bold) typeface = Typeface.create("sans-serif", Typeface.BOLD)
        setLineSpacing(0f, 1.15f)
    }

    private fun button(label: String, filled: Boolean, onClick: () -> Unit) = Button(this).apply {
        text = label
        isAllCaps = false
        textSize = 16f
        typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
        stateListAnimator = null
        setTextColor(if (filled) INDIGO else Color.WHITE)
        background = GradientDrawable().apply {
            cornerRadius = dp(6).toFloat()
            if (filled) setColor(Color.WHITE) else setStroke(dp(1), Color.argb(130, 255, 255, 255))
        }
        minHeight = dp(54)
        layoutParams = LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT)
        setOnClickListener { onClick() }
    }

    /** Ndop cloth: rows of white lozenges and rings, faint, on indigo. */
    private class Cloth(c: Context) : View(c) {
        private val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            color = Color.WHITE
            alpha = 34
            strokeWidth = c.resources.displayMetrics.density * 1.6f
        }
        private val lozenge = Path()
        override fun onDraw(canvas: Canvas) {
            canvas.drawColor(INDIGO)
            val cell = resources.displayMetrics.density * 72
            var y = 0f
            var row = 0
            while (y < height + cell) {
                var x = if (row % 2 == 0) 0f else cell / 2
                while (x < width + cell) {
                    val r = cell * 0.25f
                    lozenge.reset()
                    lozenge.moveTo(x, y - r); lozenge.lineTo(x + r, y); lozenge.lineTo(x, y + r); lozenge.lineTo(x - r, y); lozenge.close()
                    canvas.drawPath(lozenge, paint)
                    canvas.drawCircle(x + cell / 2, y, cell * 0.08f, paint)
                    x += cell
                }
                y += cell / 2
                row++
            }
        }
    }

    companion object {
        const val EXTRA_PKG = "pkg"
        const val EXTRA_TITLE = "title"
        const val EXTRA_UNTIL = "until"
        const val EXTRA_REASON = "reason"
        const val EXTRA_LIMIT = "limit"

        val INDIGO = Color.rgb(0x1B, 0x24, 0x70)

        @Suppress("DEPRECATION")
        fun labelOf(c: Context, pkg: String): String = try {
            c.packageManager.getApplicationLabel(c.packageManager.getApplicationInfo(pkg, 0)).toString()
        } catch (e: PackageManager.NameNotFoundException) {
            "This app"
        }
    }
}
