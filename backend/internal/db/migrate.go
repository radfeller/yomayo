package db

import (
	"context"
	"log"
)

func Migrate() error {
	queries := []string{
		`CREATE TABLE IF NOT EXISTS users (
			id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
			username VARCHAR(32) UNIQUE NOT NULL,
			email VARCHAR(255) UNIQUE NOT NULL,
			password_hash TEXT NOT NULL,
			avatar_url TEXT,
			created_at TIMESTAMPTZ DEFAULT NOW()
		)`,
		`CREATE TABLE IF NOT EXISTS servers (
			id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
			name VARCHAR(100) NOT NULL,
			owner_id UUID REFERENCES users(id) ON DELETE CASCADE,
			icon_url TEXT,
			created_at TIMESTAMPTZ DEFAULT NOW()
		)`,
		`CREATE TABLE IF NOT EXISTS channels (
			id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
			server_id UUID REFERENCES servers(id) ON DELETE CASCADE,
			name VARCHAR(100) NOT NULL,
			type VARCHAR(20) DEFAULT 'text',
			created_at TIMESTAMPTZ DEFAULT NOW()
		)`,
		`CREATE TABLE IF NOT EXISTS messages (
			id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
			channel_id UUID REFERENCES channels(id) ON DELETE CASCADE,
			user_id UUID REFERENCES users(id) ON DELETE CASCADE,
			content TEXT NOT NULL,
			created_at TIMESTAMPTZ DEFAULT NOW()
		)`,
		`CREATE TABLE IF NOT EXISTS server_members (
			server_id UUID REFERENCES servers(id) ON DELETE CASCADE,
			user_id UUID REFERENCES users(id) ON DELETE CASCADE,
			role VARCHAR(20) DEFAULT 'member',
			joined_at TIMESTAMPTZ DEFAULT NOW(),
			PRIMARY KEY (server_id, user_id)
		)`,
		`CREATE TABLE IF NOT EXISTS cosmetic_items (
			id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
			name VARCHAR(100) NOT NULL,
			type VARCHAR(50) NOT NULL,
			description TEXT,
			price_rub INTEGER NOT NULL DEFAULT 0,
			asset_url TEXT,
			is_active BOOLEAN DEFAULT true,
			created_at TIMESTAMPTZ DEFAULT NOW()
		)`,

		`CREATE TABLE IF NOT EXISTS user_cosmetics (
			id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
			user_id UUID REFERENCES users(id) ON DELETE CASCADE,
			item_id UUID REFERENCES cosmetic_items(id) ON DELETE CASCADE,
			is_equipped BOOLEAN DEFAULT false,
			purchased_at TIMESTAMPTZ DEFAULT NOW(),
			UNIQUE(user_id, item_id)
		)`,
		`CREATE TABLE IF NOT EXISTS invites (
			id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
			server_id UUID REFERENCES servers(id) ON DELETE CASCADE,
			code VARCHAR(20) UNIQUE NOT NULL,
			created_by UUID REFERENCES users(id) ON DELETE CASCADE,
			created_at TIMESTAMPTZ DEFAULT NOW()
		)`,
		`CREATE TABLE IF NOT EXISTS direct_messages (
		id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
		from_user_id UUID REFERENCES users(id) ON DELETE CASCADE,
		to_user_id UUID REFERENCES users(id) ON DELETE CASCADE,
		content TEXT NOT NULL,
		created_at TIMESTAMPTZ DEFAULT NOW()
		)`,
		`CREATE TABLE IF NOT EXISTS dm_conversations (
		id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
		user1_id UUID REFERENCES users(id) ON DELETE CASCADE,
		user2_id UUID REFERENCES users(id) ON DELETE CASCADE,
		updated_at TIMESTAMPTZ DEFAULT NOW(),
		UNIQUE(user1_id, user2_id)
		)`,
		`ALTER TABLE users ADD COLUMN IF NOT EXISTS status VARCHAR(20) DEFAULT 'online'`,
		`ALTER TABLE users ADD COLUMN IF NOT EXISTS status_text VARCHAR(100) DEFAULT ''`,
		`ALTER TABLE users ADD COLUMN IF NOT EXISTS banner_color VARCHAR(7) DEFAULT '#d94f2b'`,
		`ALTER TABLE users ADD COLUMN IF NOT EXISTS profile_badge VARCHAR(50) DEFAULT ''`,
	}

	for _, q := range queries {
		if _, err := Pool.Exec(context.Background(), q); err != nil {
			return err
		}
	}

	log.Println("Миграции выполнены успешно")
	return nil
}
