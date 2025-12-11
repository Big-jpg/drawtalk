CREATE TABLE `rooms` (
	`id` int AUTO_INCREMENT NOT NULL,
	`roomId` varchar(64) NOT NULL,
	`userId` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `rooms_id` PRIMARY KEY(`id`),
	CONSTRAINT `rooms_roomId_unique` UNIQUE(`roomId`)
);
--> statement-breakpoint
CREATE TABLE `strokes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`strokeId` varchar(64) NOT NULL,
	`roomId` varchar(64) NOT NULL,
	`turnId` varchar(64),
	`layer` enum('user_visible','ai_visible','ai_hidden') NOT NULL,
	`actor` enum('user','ai') NOT NULL,
	`tool` enum('pen','eraser','marker','shape') NOT NULL,
	`color` varchar(32) NOT NULL DEFAULT '#000000',
	`width` int NOT NULL DEFAULT 2,
	`points` json NOT NULL,
	`meta` json,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `strokes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `turns` (
	`id` int AUTO_INCREMENT NOT NULL,
	`turnId` varchar(64) NOT NULL,
	`roomId` varchar(64) NOT NULL,
	`interpretation` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `turns_id` PRIMARY KEY(`id`),
	CONSTRAINT `turns_turnId_unique` UNIQUE(`turnId`)
);
