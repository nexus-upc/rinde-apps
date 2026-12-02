package com.nexus.rinde.mobile.ui.queue

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Button
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.nexus.rinde.mobile.data.local.ExpenseQueuePayload
import com.nexus.rinde.mobile.data.local.IncidentQueuePayload
import com.nexus.rinde.mobile.data.local.LocationQueuePayload
import com.nexus.rinde.mobile.data.local.QueueItemEntity
import com.nexus.rinde.mobile.data.local.QueueItemStatus
import com.nexus.rinde.mobile.data.local.QueueItemType
import com.nexus.rinde.mobile.ui.common.RindeCard
import com.nexus.rinde.mobile.ui.common.NoticeText
import com.nexus.rinde.mobile.ui.common.categoryLabel
import com.nexus.rinde.mobile.ui.common.formatSizeKb
import com.nexus.rinde.mobile.ui.common.incidentTypeLabel
import com.nexus.rinde.mobile.ui.common.localTime
import com.nexus.rinde.mobile.ui.common.queueStatusLabel
import com.nexus.rinde.mobile.ui.theme.RindeColors
import java.util.Locale

private enum class QueueFilter {
    ALL,
    EXPENSES,
    INCIDENTS,
    LOCATIONS,
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun QueueScreen(
    state: QueueUiState,
    isOnline: Boolean,
    onRetryAll: () -> Unit,
    onRetrySingle: (String) -> Unit,
    onEditRejected: (QueueItemEntity) -> Unit,
    onDiscard: (String) -> Unit,
) {
    var selectedFilter by rememberSaveable { mutableStateOf(QueueFilter.ALL) }
    val expenseItems = state.items.filter { it.queueType == QueueItemType.EXPENSE }
    val incidentItems = state.items.filter { it.queueType == QueueItemType.INCIDENT }
    val locationItems = state.items.filter { it.queueType == QueueItemType.LOCATION }

    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(
                if (state.pendingCount == 0) {
                    "Sin registros pendientes"
                } else {
                    "${state.pendingCount} registro(s) en cola local"
                },
                style = MaterialTheme.typography.bodyMedium,
            )
        }
        val statusText = when {
            !isOnline -> "Sin señal"
            state.activeSyncKeys.isNotEmpty() -> "Sincronizando"
            state.pendingCount > 0 -> "En espera"
            else -> "Al día"
        }
        Surface(
            color = MaterialTheme.colorScheme.surfaceContainer,
            shape = MaterialTheme.shapes.small,
        ) {
            Text(
                text = statusText,
                style = MaterialTheme.typography.labelLarge,
                modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
            )
        }
    }

    Surface(
        color = MaterialTheme.colorScheme.surfaceContainer,
        shape = MaterialTheme.shapes.medium,
        modifier = Modifier.fillMaxWidth(),
    ) {
        val helpText = if (locationItems.isNotEmpty()) {
            "Los gastos e incidencias se conservan tras cerrar o reiniciar el teléfono y se envían con " +
                "clave única sin duplicarse.\n" +
                "Las ubicaciones del viaje se envían en cuanto vuelve la señal."
        } else {
            "Los gastos e incidencias se conservan tras cerrar o reiniciar el teléfono y se envían con " +
                "clave única sin duplicarse."
        }
        Text(
            text = helpText,
            style = MaterialTheme.typography.bodyMedium,
            modifier = Modifier.padding(14.dp),
        )
    }

    if (state.error.isNotBlank()) NoticeText(state.error, error = true)
    if (state.message.isNotBlank()) NoticeText(state.message)

    if (state.items.isEmpty()) {
        Text(
            "No tienes gastos ni incidencias pendientes de envío.",
            style = MaterialTheme.typography.bodyMedium,
        )
    } else {
        FlowRow(
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
            modifier = Modifier.fillMaxWidth(),
        ) {
            FilterChip(
                selected = selectedFilter == QueueFilter.ALL,
                onClick = { selectedFilter = QueueFilter.ALL },
                label = { Text("Todos (${state.items.size})", maxLines = 1) },
            )
            FilterChip(
                selected = selectedFilter == QueueFilter.EXPENSES,
                onClick = { selectedFilter = QueueFilter.EXPENSES },
                label = { Text("Gastos (${expenseItems.size})", maxLines = 1) },
            )
            FilterChip(
                selected = selectedFilter == QueueFilter.INCIDENTS,
                onClick = { selectedFilter = QueueFilter.INCIDENTS },
                label = { Text("Incidencias (${incidentItems.size})", maxLines = 1) },
            )
            if (locationItems.isNotEmpty()) {
                FilterChip(
                    selected = selectedFilter == QueueFilter.LOCATIONS,
                    onClick = { selectedFilter = QueueFilter.LOCATIONS },
                    label = { Text("Ubicaciones (${locationItems.size})", maxLines = 1) },
                )
            }
        }

        val visibleItems = when (selectedFilter) {
            QueueFilter.ALL -> state.items
            QueueFilter.EXPENSES -> expenseItems
            QueueFilter.INCIDENTS -> incidentItems
            QueueFilter.LOCATIONS -> locationItems
        }

        if (visibleItems.isEmpty()) {
            Text(
                "No hay registros en esta categoría.",
                style = MaterialTheme.typography.bodyMedium,
            )
        } else {
            visibleItems.forEach { item ->
                QueueItemCard(
                    item = item,
                    isOnline = isOnline,
                    syncing = state.activeSyncKeys.contains(item.idempotencyKey),
                    busy = state.busy,
                    onRetrySingle = onRetrySingle,
                    onEditRejected = onEditRejected,
                    onDiscard = onDiscard,
                )
            }
        }

        if (state.retryableCount > 0) {
            Button(
                onClick = onRetryAll,
                enabled = !state.busy,
                modifier = Modifier.fillMaxWidth().heightIn(min = 44.dp),
            ) {
                Text("Reintentar todo (${state.retryableCount})")
            }
        }
    }
}

@Composable
private fun QueueItemCard(
    item: QueueItemEntity,
    isOnline: Boolean,
    syncing: Boolean,
    busy: Boolean,
    onRetrySingle: (String) -> Unit,
    onEditRejected: (QueueItemEntity) -> Unit,
    onDiscard: (String) -> Unit,
) {
    val badgeText = queueStatusLabel(item.queueStatus, isOnline, syncing)
    val tripLabel = item.tripCode.ifBlank { item.tripId.take(8) }
    val isIncident = item.queueType == QueueItemType.INCIDENT
    val isLocation = item.queueType == QueueItemType.LOCATION

    val cardTitle: String
    val cardDetail: String
    when (item.queueType) {
        QueueItemType.INCIDENT -> {
            val payload = IncidentQueuePayload.fromJson(item.payloadJson)
            cardTitle = "Incidencia: ${incidentTypeLabel(payload.type)}"
            cardDetail = "Viaje $tripLabel | ${payload.description}"
        }
        QueueItemType.LOCATION -> {
            val payload = LocationQueuePayload.fromJson(item.payloadJson)
            cardTitle = "Ubicación en ruta"
            cardDetail = String.format(
                Locale.US,
                "Viaje %s | %s | %.5f, %.5f",
                tripLabel,
                localTime(payload.recordedAt),
                payload.latitude,
                payload.longitude,
            )
        }
        QueueItemType.EXPENSE -> {
            val payload = ExpenseQueuePayload.fromJson(item.payloadJson)
            cardTitle = "Gasto: ${categoryLabel(payload.category)}"
            cardDetail = "Viaje $tripLabel | ${payload.currency} ${payload.amount.toPlainString()} | ${payload.expenseDate}"
        }
    }

    RindeCard(modifier = Modifier.fillMaxWidth()) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Text(
                    cardTitle,
                    style = MaterialTheme.typography.titleMedium,
                )
                Text(
                    badgeText,
                    style = MaterialTheme.typography.labelLarge,
                    color = when (item.queueStatus) {
                        QueueItemStatus.REJECTED -> RindeColors.danger
                        QueueItemStatus.SYNCED -> RindeColors.success
                        else -> RindeColors.wait
                    },
                )
            }

            Text(
                cardDetail,
                style = MaterialTheme.typography.bodyMedium,
            )

            if (!isLocation) {
                if (!item.photoPath.isNullOrBlank()) {
                    val sizePart = if (item.photoSizeBytes > 0L) {
                        " (${formatSizeKb(item.photoSizeBytes)})"
                    } else {
                        ""
                    }
                    val defaultName = if (isIncident) "incidencia.jpg" else "comprobante.jpg"
                    Text(
                        "Foto ${item.photoFileName ?: defaultName}$sizePart guardada en dispositivo",
                        style = MaterialTheme.typography.bodySmall,
                    )
                } else {
                    Text(
                        if (isIncident) "Sin foto adjunta" else "Sin comprobante adjunto",
                        style = MaterialTheme.typography.bodySmall,
                    )
                }
            }

            if (item.queueStatus == QueueItemStatus.PHOTO_PENDING) {
                Text(
                    if (isIncident) {
                        "Incidencia registrada en el servidor, pendiente solo de subir la foto."
                    } else {
                        "Gasto sincronizado en el servidor, pendiente solo de subir la foto."
                    },
                    style = MaterialTheme.typography.bodySmall,
                )
            }

            if (item.errorMessage.isNotBlank()) {
                Text(
                    item.errorMessage,
                    color = MaterialTheme.colorScheme.error,
                    style = MaterialTheme.typography.bodySmall,
                )
            }

            if (item.queueStatus == QueueItemStatus.REJECTED) {
                Row(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    OutlinedButton(
                        onClick = { onEditRejected(item) },
                        enabled = !busy && !syncing,
                        modifier = Modifier.weight(1f),
                    ) {
                        Text("Corregir")
                    }
                    TextButton(
                        onClick = { onDiscard(item.idempotencyKey) },
                        enabled = !busy && !syncing,
                    ) {
                        Text("Descartar")
                    }
                }
            } else {
                OutlinedButton(
                    onClick = { onRetrySingle(item.idempotencyKey) },
                    enabled = !busy && !syncing,
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Text(if (syncing) "Enviando..." else "Reintentar envío")
                }
            }
        }
    }
}
