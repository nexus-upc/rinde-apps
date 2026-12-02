package com.nexus.rinde.mobile.ui.theme

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.ExperimentalTextApi
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontVariation
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import com.nexus.rinde.mobile.R

// Tonos de la paleta piedra que Material 3 no cubre.
object RindeColors {
    val surface = Color(0xFFF5F5F4)
    val muted = Color(0xFF57534E)
    val subtle = Color(0xFF78716C)
    val band = Color(0xFF1C1917)
    val onBand = Color(0xFFFFFFFF)
    val onBandMuted = Color(0xFFD6D3D1)
    val success = Color(0xFF067647)
    val wait = Color(0xFF8A5A12)
    val waitBg = Color(0xFFFBF0DC)
    val waitInk = Color(0xFF4A3200)
    val notice = Color(0xFFF59E0B)
    val danger = Color(0xFFB42318)
    val dangerBg = Color(0xFFFEF3F2)
}

@OptIn(ExperimentalTextApi::class)
private val DmSans = FontFamily(
    Font(
        R.font.dm_sans,
        FontWeight.W400,
        variationSettings = FontVariation.Settings(FontVariation.weight(400)),
    ),
    Font(
        R.font.dm_sans,
        FontWeight.W500,
        variationSettings = FontVariation.Settings(FontVariation.weight(500)),
    ),
    Font(
        R.font.dm_sans,
        FontWeight.W600,
        variationSettings = FontVariation.Settings(FontVariation.weight(600)),
    ),
)

private val DefaultTypography = Typography()

private fun TextStyle.dm(
    weight: FontWeight? = null,
    letterSpacing: TextUnit? = null,
): TextStyle = copy(
    fontFamily = DmSans,
    fontWeight = weight ?: fontWeight,
    letterSpacing = letterSpacing ?: this.letterSpacing,
)

private val Title = (-0.02).em

private val RindeTypography = Typography(
    displayLarge = DefaultTypography.displayLarge.dm(),
    displayMedium = DefaultTypography.displayMedium.dm(),
    displaySmall = DefaultTypography.displaySmall.dm(),
    headlineLarge = DefaultTypography.headlineLarge.dm(FontWeight.W600, Title),
    headlineMedium = DefaultTypography.headlineMedium.dm(FontWeight.W600, Title),
    headlineSmall = DefaultTypography.headlineSmall.dm(FontWeight.W600, Title),
    titleLarge = DefaultTypography.titleLarge.dm(FontWeight.W600, Title),
    titleMedium = DefaultTypography.titleMedium.dm(FontWeight.W600),
    titleSmall = DefaultTypography.titleSmall.dm(),
    bodyLarge = DefaultTypography.bodyLarge.dm(),
    bodyMedium = DefaultTypography.bodyMedium.dm(),
    bodySmall = DefaultTypography.bodySmall.dm(),
    labelLarge = DefaultTypography.labelLarge.dm(FontWeight.W500),
    labelMedium = DefaultTypography.labelMedium.dm(),
    labelSmall = DefaultTypography.labelSmall.dm(),
)

private val RindeShapes = Shapes(
    extraSmall = RoundedCornerShape(12.dp),
    small = RoundedCornerShape(16.dp),
    medium = RoundedCornerShape(16.dp),
    large = RoundedCornerShape(24.dp),
    extraLarge = RoundedCornerShape(28.dp),
)

// Solo esquema claro: el lienzo no define modo oscuro.
@Composable
fun RindeTheme(content: @Composable () -> Unit) {
    val scheme = lightColorScheme(
        primary = Color(0xFF1C1917),
        onPrimary = Color(0xFFFFFFFF),
        background = Color(0xFFFFFFFF),
        onBackground = Color(0xFF1C1917),
        surface = Color(0xFFFFFFFF),
        onSurface = Color(0xFF1C1917),
        surfaceVariant = Color(0xFFF5F5F4),
        surfaceContainerLowest = Color(0xFFFFFFFF),
        surfaceContainerLow = Color(0xFFF5F5F4),
        surfaceContainer = Color(0xFFF5F5F4),
        surfaceContainerHigh = Color(0xFFF5F5F4),
        surfaceContainerHighest = Color(0xFFF5F5F4),
        onSurfaceVariant = Color(0xFF57534E),
        outline = Color(0xFFD6D3D1),
        outlineVariant = Color(0xFFE7E5E4),
        secondaryContainer = Color(0xFF1C1917),
        onSecondaryContainer = Color(0xFFFFFFFF),
        error = Color(0xFFB42318),
        errorContainer = Color(0xFFFEF3F2),
        onErrorContainer = Color(0xFFB42318),
    )
    MaterialTheme(
        colorScheme = scheme,
        typography = RindeTypography,
        shapes = RindeShapes,
        content = content,
    )
}
