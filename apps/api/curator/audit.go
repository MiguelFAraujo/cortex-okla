package curator

import (
	"context"
	"fmt"
	"time"

	cortex "cortex-api/domain"
	"cortex-api/storage"
	"github.com/google/uuid"
)

type AuditLog struct {
	storage storage.Storage
}

func NewAuditLog(s storage.Storage) *AuditLog {
	return &AuditLog{storage: s}
}

func (a *AuditLog) Record(ctx context.Context, action, entityType, entityID, actor, details string) {
	event := cortex.AuditEvent{
		ID:         fmt.Sprintf("ae-%s", uuid.New().String()[:8]),
		Action:     action,
		EntityType: entityType,
		EntityID:   entityID,
		Actor:      actor,
		Details:    details,
		CreatedAt:  time.Now(),
	}
	a.storage.Create(ctx, "audit_events", event.ID, event)
}

func (a *AuditLog) List(ctx context.Context, entityType, entityID string) ([]cortex.AuditEvent, error) {
	data, err := a.storage.List(ctx, "audit_events", storage.Filters{Limit: 100})
	if err != nil {
		return nil, err
	}

	var events []cortex.AuditEvent
	for _, item := range data {
		raw, _ := jsonMarshal(item)
		var event cortex.AuditEvent
		if err := jsonUnmarshal(raw, &event); err == nil {
			if entityType != "" && event.EntityType != entityType {
				continue
			}
			if entityID != "" && event.EntityID != entityID {
				continue
			}
			events = append(events, event)
		}
	}
	return events, nil
}
