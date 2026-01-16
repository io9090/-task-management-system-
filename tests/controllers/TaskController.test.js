const TestDataFactory = require('../helpers/TestDataFactory');
const TestAssertions = require('../helpers/TestAssertions');
const TaskController = require('../../src/controllers/TaskController');
const TaskRepository = require('../../src/repositories/TaskRepository');
const UserRepository = require('../../src/repositories/UserRepository');

describe('TaskController', () => {
    let taskController;
    let taskRepository;
    let userRepository;
    let mockStorage;
    let testUser;

    beforeEach(() => {
        mockStorage = TestDataFactory.createMockStorage();
        taskRepository = new TaskRepository(mockStorage);
        userRepository = new UserRepository(mockStorage);
        taskController = new TaskController(taskRepository, userRepository);

        const userData = TestDataFactory.createValidUserData();
        testUser = userRepository.create(userData);
        taskController.setCurrentUser(testUser.id);
    });

    /* =========================
       TASK CREATION
    ========================= */
    describe('Task Creation', () => {
        test('should create task successfully', () => {
            const taskData = TestDataFactory.createValidTaskData();
            const response = taskController.createTask(taskData);

            TestAssertions.assertControllerResponse(response, true);
            expect(response.data.title).toBe(taskData.title);
            expect(response.data.ownerId).toBe(testUser.id);
        });

        test('should fail when user not logged in', () => {
            taskController.currentUser = null;
            const response = taskController.createTask(
                TestDataFactory.createValidTaskData()
            );

            TestAssertions.assertControllerResponse(response, false);
            expect(response.error).toBe('User harus login terlebih dahulu');
        });
    });

    /* =========================
       TASK RETRIEVAL
    ========================= */
    describe('Task Retrieval', () => {
        let testTask;

        beforeEach(() => {
            testTask = taskController.createTask(
                TestDataFactory.createValidTaskData()
            ).data;
        });

        test('should get all user tasks', () => {
            const response = taskController.getTasks();

            TestAssertions.assertControllerResponse(response, true);
            expect(response.data).toHaveLength(1);
        });

        test('should get task by ID', () => {
            const response = taskController.getTask(testTask.id);

            TestAssertions.assertControllerResponse(response, true);
            expect(response.data.id).toBe(testTask.id);
        });
    });

    /* =========================
       TASK UPDATES
    ========================= */
    describe('Task Updates', () => {
        let testTask;

        beforeEach(() => {
            testTask = taskController.createTask(
                TestDataFactory.createValidTaskData()
            ).data;
        });

        test('should update task successfully', () => {
            const response = taskController.updateTask(testTask.id, {
                title: 'Updated',
                priority: 'high'
            });

            TestAssertions.assertControllerResponse(response, true);
            expect(response.data.title).toBe('Updated');
            expect(response.data.priority).toBe('high');
        });
    });

    /* =========================
       TASK DELETION
    ========================= */
    describe('Task Deletion', () => {
        let testTask;

        beforeEach(() => {
            testTask = taskController.createTask(
                TestDataFactory.createValidTaskData()
            ).data;
        });

        test('should delete task successfully', () => {
            const response = taskController.deleteTask(testTask.id);

            TestAssertions.assertControllerResponse(response, true);
            expect(response.message).toContain('berhasil dihapus');
        });
    });

    /* =========================
       SEARCH & STATS
    ========================= */
    describe('Task Search and Statistics', () => {
        beforeEach(() => {
            const tasks = TestDataFactory.createMultipleTasks(3);
            tasks.forEach(t => taskController.createTask(t));
        });

        test('should search tasks', () => {
            const response = taskController.searchTasks('Task 1');

            TestAssertions.assertControllerResponse(response, true);
            expect(response.data).toHaveLength(1);
        });

        test('should get task statistics', () => {
            const response = taskController.getTaskStats();

            TestAssertions.assertControllerResponse(response, true);
            expect(response.data.total).toBe(3);
        });
    });

    /* =========================
       CATEGORY MANAGEMENT ✅
    ========================= */
    describe('Category Management', () => {
        let testTask;

        beforeEach(() => {
            const taskData = TestDataFactory.createValidTaskData({
                category: 'work'
            });
            testTask = taskController.createTask(taskData).data;
        });

        test('should get tasks by category', () => {
            const response = taskController.getTasksByCategory('work');

            TestAssertions.assertControllerResponse(response, true);
            expect(response.data).toHaveLength(1);
            expect(response.data[0].category).toBe('work');
            expect(response.category).toBe('work');
            expect(response.categoryDisplayName).toBe('Work & Business');
        });

        test('should fail with invalid category', () => {
            const response = taskController.getTasksByCategory('invalid');

            TestAssertions.assertControllerResponse(response, false);
            expect(response.error).toBe('Kategori tidak valid');
        });

        test('should get category statistics', () => {
            taskController.createTask(
                TestDataFactory.createValidTaskData({ category: 'personal' })
            );
            taskController.createTask(
                TestDataFactory.createValidTaskData({ category: 'study' })
            );

            const response = taskController.getCategoryStats();

            TestAssertions.assertControllerResponse(response, true);
            expect(response.data.byCategory.work.total).toBe(1);
            expect(response.data.byCategory.personal.total).toBe(1);
            expect(response.data.byCategory.study.total).toBe(1);
        });

        test('should update task category', () => {
            const response = taskController.updateTaskCategory(
                testTask.id,
                'personal'
            );

            TestAssertions.assertControllerResponse(response, true);
            expect(response.data.category).toBe('personal');
            expect(response.message).toContain('Personal');
        });

        test('should get available categories', () => {
            const response = taskController.getAvailableCategories();

            TestAssertions.assertControllerResponse(response, true);
            expect(Array.isArray(response.data)).toBe(true);
            expect(response.data[0]).toHaveProperty('value');
            expect(response.data[0]).toHaveProperty('label');
        });
    });
});
