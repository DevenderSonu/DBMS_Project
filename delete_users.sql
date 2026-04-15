-- Delete users with id 17 and 18
DELETE FROM users WHERE id = 17;
DELETE FROM users WHERE id = 18;

-- Show all users after deletion
SELECT * FROM users;
