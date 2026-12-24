CREATE TABLE `bookings` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`site` text NOT NULL,
	`kind` text NOT NULL,
	`bay` text NOT NULL,
	`plate` text NOT NULL,
	`start_at` integer NOT NULL,
	`end_at` integer NOT NULL,
	`status` text NOT NULL,
	`created` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `booking_history` ON `bookings` (`owner`,`created`);--> statement-breakpoint
CREATE INDEX `my_active` ON `bookings` (`owner`,`status`,`end_at`);--> statement-breakpoint
CREATE TABLE `slots` (
	`site` text NOT NULL,
	`bay` text NOT NULL,
	`stamp` integer NOT NULL,
	`owner` text NOT NULL,
	`plate` text NOT NULL,
	`booking` text NOT NULL,
	PRIMARY KEY(`site`, `bay`, `stamp`),
	FOREIGN KEY (`booking`) REFERENCES `bookings`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `one_vehicle_at_a_time` ON `slots` (`owner`,`plate`,`stamp`);--> statement-breakpoint
CREATE INDEX `find_slots` ON `slots` (`site`,`stamp`);--> statement-breakpoint
CREATE INDEX `release_slots` ON `slots` (`booking`);